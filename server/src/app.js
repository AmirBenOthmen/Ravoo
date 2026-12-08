import bcrypt from 'bcryptjs'
import cors from 'cors'
import express from 'express'

import {
  HttpError,
  proOf,
  readUser,
  requirePro,
  requireUser,
  signToken,
} from './auth.js'
import { col, newId, out, outAll } from './db.js'

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

const now = () => new Date().toISOString()

const text = (value, max = 500) =>
  typeof value === 'string' ? value.trim().slice(0, max) : ''

const num = (value, fallback = 0) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

/** "9:30 AM", "09:30" or "09:30:00" -> "09:30"; '' when unparsable. */
export const normalizeTime = (value) => {
  const match = String(value ?? '')
    .trim()
    .match(/^(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*(AM|PM))?$/i)
  if (!match) return ''
  let hour = Number(match[1])
  const minute = Number(match[2])
  if (match[3]) {
    hour %= 12
    if (/PM/i.test(match[3])) hour += 12
  }
  if (hour > 23 || minute > 59) return ''
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

const STATUSES =['Pending', 'Confirmed', 'In progress', 'Done', 'No-show', 'Cancelled']
// Images are stored inline as data URIs, so allow a few MB per field.
const IMAGE_MAX = 6_000_000

const slugify = (value) =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'pro'

async function uniqueSlug(base) {
  let slug = slugify(base)
  for (let n = 2; await col('pros').findOne({ slug }); n += 1) {
    slug = `${slugify(base)}-${n}`
  }
  return slug
}

const publicUser = (user, pro) => ({
  id: user._id,
  email: user.email,
  fullName: user.full_name,
  phone: user.phone || '',
  role: user.role,
  proId: pro?._id ?? null,
  preferences: user.preferences ?? null,
})

const list = (value, max, map) => (Array.isArray(value) ? value.slice(0, max).map(map) : [])

/** Client profile extras (addresses, cars, settings). Never full card numbers. */
function cleanPreferences(value) {
  const prefs = value && typeof value === 'object' ? value : {}
  const notifications = prefs.notifications && typeof prefs.notifications === 'object' ? prefs.notifications : {}
  return {
    addresses: list(prefs.addresses, 10, (item) => ({
      label: text(item?.label, 40),
      address: text(item?.address, 200),
      note: text(item?.note, 200),
    })),
    payments: list(prefs.payments, 5, (item) => ({
      brand: text(item?.brand, 20),
      last4: text(item?.last4, 4).replace(/\D/g, ''),
      expiry: text(item?.expiry, 7),
    })),
    garage: list(prefs.garage, 10, (item) => ({
      brand: text(item?.brand, 40),
      model: text(item?.model, 40),
      plate: text(item?.plate, 20),
      year: text(item?.year, 4),
    })),
    notifications: {
      reminders: Boolean(notifications.reminders ?? true),
      newWork: Boolean(notifications.newWork ?? true),
      promotions: Boolean(notifications.promotions),
    },
    language: ['EN', 'FR', 'AR'].includes(prefs.language) ? prefs.language : 'EN',
  }
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** 0 = Sunday … 6 = Saturday; Sunday short day, closed by default. */
export const defaultHours = (proId) =>
  DAY_NAMES.map((day_name, day_of_week) => ({
    _id: newId(),
    pro_id: proId,
    day_of_week,
    day_name,
    start_time: day_of_week === 0 ? '10:00' : '09:00',
    end_time: day_of_week === 0 ? '14:00' : '19:00',
    is_enabled: day_of_week !== 0,
  }))

const durationMinutes = (duration, fallback = 30) =>
  Number.parseInt(String(duration ?? ''), 10) || fallback

/** Recomputes a pro's rating and review count from its reviews. */
async function refreshRating(proId) {
  const [stats] = await col('reviews')
    .aggregate([
      { $match: { pro_id: proId } },
      { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ])
    .toArray()
  await col('pros').updateOne(
    { _id: proId },
    {
      $set: {
        rating: stats ? Math.round(stats.avg * 100) / 100 : 0,
        review_count: stats?.count ?? 0,
      },
    },
  )
}

/** Keeps the pro's CRM list in sync with the people who book. */
async function ensureClient(proId, name, extra = {}) {
  if (!name || name === 'Blocked') return
  await col('clients').updateOne(
    { pro_id: proId, name },
    {
      $setOnInsert: {
        _id: newId(),
        pro_id: proId,
        name,
        phone: extra.phone || '',
        email: extra.email || null,
        visits: 0,
        spent: 0,
        last_visit: null,
        created_at: now(),
      },
    },
    { upsert: true },
  )
}

/* -------------------------------------------------------------------------- */
/*  App                                                                       */
/* -------------------------------------------------------------------------- */

export function createApp() {
  const app = express()
  app.use(cors())
  app.use(express.json({ limit: '20mb' }))
  app.use(readUser)

  app.get('/health', (_req, res) => res.json({ ok: true }))

  /* ------------------------------- Auth --------------------------------- */

  app.post('/auth/signup', async (req, res) => {
    const email = text(req.body?.email, 200).toLowerCase()
    const password = String(req.body?.password ?? '')
    const fullName = text(req.body?.full_name, 120)
    const role = req.body?.role === 'pro' ? 'pro' : 'client'

    if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Enter a valid email')
    if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters')
    if (!fullName) throw new HttpError(400, 'Enter your full name')
    if (await col('users').findOne({ email })) {
      throw new HttpError(409, 'An account with this email already exists')
    }

    const user = {
      _id: newId(),
      email,
      password_hash: await bcrypt.hash(password, 10),
      full_name: fullName,
      phone: '',
      role,
      created_at: now(),
    }
    await col('users').insertOne(user)
    res.status(201).json({ token: signToken(user._id), user: publicUser(user, null) })
  })

  app.post('/auth/login', async (req, res) => {
    const email = text(req.body?.email, 200).toLowerCase()
    const password = String(req.body?.password ?? '')
    const user = await col('users').findOne({ email })
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      throw new HttpError(401, 'Wrong email or password')
    }
    const pro = await proOf(user)
    res.json({ token: signToken(user._id), user: publicUser(user, pro) })
  })

  app.get('/auth/me', requireUser, async (req, res) => {
    const pro = await proOf(req.user)
    res.json({ user: publicUser(req.user, pro), pro: out(pro) })
  })

  app.patch('/auth/me', requireUser, async (req, res) => {
    const patch = {}
    if (req.body?.full_name !== undefined) {
      const name = text(req.body.full_name, 120)
      if (!name) throw new HttpError(400, 'Name cannot be empty')
      patch.full_name = name
    }
    if (req.body?.phone !== undefined) patch.phone = text(req.body.phone, 40)
    if (req.body?.role === 'client' || req.body?.role === 'pro') patch.role = req.body.role
    if (req.body?.preferences !== undefined) patch.preferences = cleanPreferences(req.body.preferences)
    await col('users').updateOne({ _id: req.user._id }, { $set: patch })
    const user = await col('users').findOne({ _id: req.user._id })
    res.json({ user: publicUser(user, await proOf(user)) })
  })

  /* ------------------------------- Pros --------------------------------- */

  app.get('/pros', async (_req, res) => {
    const pros = await col('pros').find().sort({ rating: -1, created_at: 1 }).toArray()
    res.json(outAll(pros))
  })

  app.get('/pros/me', requireUser, async (req, res) => {
    res.json(out(await proOf(req.user)))
  })

  app.post('/pros/me', requireUser, async (req, res) => {
    if (await proOf(req.user)) throw new HttpError(409, 'You already have a pro profile')
    const body = req.body ?? {}
    const businessName = text(body.business_name, 120)
    if (!businessName) throw new HttpError(400, 'Enter your business name')

    const pro = {
      _id: newId(),
      user_id: req.user._id,
      slug: await uniqueSlug(businessName),
      business_name: businessName,
      owner_name: text(body.owner_name, 120) || req.user.full_name,
      phone: text(body.phone, 40) || req.user.phone || '',
      profession: text(body.profession, 60) || 'Professional',
      bio: text(body.bio, 1000),
      address: text(body.address, 200),
      city: text(body.city, 80) || text(body.address, 200).split(',').pop()?.trim() || '',
      latitude: null,
      longitude: null,
      rating: 0,
      review_count: 0,
      avatar_url: text(body.avatar_url, IMAGE_MAX) || null,
      cover_url: text(body.cover_url, IMAGE_MAX) || null,
      is_paused: false,
      buffer_minutes: 10,
      created_at: now(),
    }
    await col('pros').insertOne(pro)
    await col('working_hours').insertMany(defaultHours(pro._id))

    const services = Array.isArray(body.services) ? body.services : []
    const rows = services
      .map((service) => ({
        _id: newId(),
        pro_id: pro._id,
        name: text(service?.name, 120),
        duration: text(service?.duration, 30) || '30 min',
        duration_minutes: durationMinutes(service?.duration),
        price: Math.max(0, num(service?.price)),
        is_active: true,
        created_at: now(),
      }))
      .filter((service) => service.name)
    if (rows.length) await col('services').insertMany(rows)

    const firstPhoto = text(body.portfolio_image, IMAGE_MAX)
    if (firstPhoto) {
      await col('portfolio_items').insertOne({
        _id: newId(),
        pro_id: pro._id,
        image: firstPhoto,
        images: [firstPhoto],
        caption: 'First look on Ravoo.',
        album: rows[0]?.name || 'Work',
        service: rows[0]?.name || '',
        price: rows[0]?.price ?? 0,
        views: 0,
        saves: 0,
        bookings: 0,
        created_at: now(),
      })
    }

    await col('users').updateOne({ _id: req.user._id }, { $set: { role: 'pro' } })
    res.status(201).json(out(pro))
  })

  app.patch('/pros/me', requirePro, async (req, res) => {
    const body = req.body ?? {}
    const patch = {}
    for (const [key, max] of [
      ['business_name', 120],
      ['owner_name', 120],
      ['phone', 40],
      ['profession', 60],
      ['bio', 1000],
      ['address', 200],
      ['city', 80],
      ['avatar_url', IMAGE_MAX],
      ['cover_url', IMAGE_MAX],
    ]) {
      if (body[key] !== undefined && body[key] !== null) patch[key] = text(body[key], max)
    }
    if (patch.business_name === '') delete patch.business_name
    if (body.is_paused !== undefined) patch.is_paused = Boolean(body.is_paused)
    if (body.buffer_minutes !== undefined) {
      patch.buffer_minutes = Math.max(0, Math.min(120, num(body.buffer_minutes)))
    }
    await col('pros').updateOne({ _id: req.pro._id }, { $set: patch })
    res.json(out(await col('pros').findOne({ _id: req.pro._id })))
  })

  app.get('/pros/:slug', async (req, res) => {
    const pro = await col('pros').findOne({
      $or: [{ slug: req.params.slug }, { _id: req.params.slug }],
    })
    if (!pro) throw new HttpError(404, 'Professional not found')
    res.json(out(pro))
  })

  /** Taken slots for the booking screen, without exposing client details. */
  app.get('/pros/:id/busy', async (req, res) => {
    const appts = await col('appointments')
      .find(
        { pro_id: req.params.id, status: { $ne: 'Cancelled' } },
        { projection: { day: 1, time: 1, service_name: 1, duration_minutes: 1, status: 1, is_block: 1 } },
      )
      .toArray()
    res.json(
      appts.map((appt) => ({
        day: appt.day,
        time: appt.time,
        service: appt.service_name,
        duration_minutes: appt.duration_minutes || 30,
        status: appt.status,
      })),
    )
  })

  /* ----------------------------- Services ------------------------------- */

  app.get('/pros/:id/services', async (req, res) => {
    const services = await col('services')
      .find({ pro_id: req.params.id, is_active: true })
      .sort({ price: 1 })
      .toArray()
    res.json(outAll(services))
  })

  app.put('/pros/me/services', requirePro, async (req, res) => {
    const list = Array.isArray(req.body) ? req.body : []
    const proId = req.pro._id
    const keep = new Set()

    for (const service of list) {
      const name = text(service?.name, 120)
      if (!name) continue
      const row = {
        pro_id: proId,
        name,
        duration: text(service.duration, 30) || '30 min',
        duration_minutes: durationMinutes(service.duration),
        price: Math.max(0, num(service.price)),
        is_active: true,
      }
      const existing =
        service.id && (await col('services').findOne({ _id: service.id, pro_id: proId }))
      if (existing) {
        await col('services').updateOne({ _id: existing._id }, { $set: row })
        keep.add(existing._id)
      } else {
        const _id = newId()
        await col('services').insertOne({ _id, ...row, created_at: now() })
        keep.add(_id)
      }
    }

    await col('services').updateMany(
      { pro_id: proId, _id: { $nin: [...keep] } },
      { $set: { is_active: false } },
    )
    const services = await col('services')
      .find({ pro_id: proId, is_active: true })
      .sort({ price: 1 })
      .toArray()
    res.json(outAll(services))
  })

  /* --------------------------- Working hours ---------------------------- */

  app.get('/pros/:id/hours', async (req, res) => {
    const hours = await col('working_hours')
      .find({ pro_id: req.params.id })
      .sort({ day_of_week: 1 })
      .toArray()
    res.json(outAll(hours))
  })

  app.put('/pros/me/hours', requirePro, async (req, res) => {
    const list = Array.isArray(req.body) ? req.body : []
    for (const slot of list) {
      const day = Math.trunc(num(slot?.day_of_week, -1))
      if (day < 0 || day > 6) continue
      const start = normalizeTime(slot.start_time)
      const end = normalizeTime(slot.end_time)
      if (!start || !end) throw new HttpError(400, 'Times must look like 09:00')
      if (slot.is_enabled && end <= start) {
        throw new HttpError(400, `${DAY_NAMES[day]}: closing time must be after opening time`)
      }
      await col('working_hours').updateOne(
        { pro_id: req.pro._id, day_of_week: day },
        {
          $set: {
            day_name: DAY_NAMES[day],
            start_time: start,
            end_time: end,
            is_enabled: Boolean(slot.is_enabled),
          },
          $setOnInsert: { _id: newId(), pro_id: req.pro._id, day_of_week: day },
        },
        { upsert: true },
      )
    }
    const hours = await col('working_hours')
      .find({ pro_id: req.pro._id })
      .sort({ day_of_week: 1 })
      .toArray()
    res.json(outAll(hours))
  })

  /* ---------------------------- Appointments ---------------------------- */

  app.get('/appointments', requireUser, async (req, res) => {
    let filter
    if (req.query.scope === 'pro') {
      const pro = await proOf(req.user)
      if (!pro) throw new HttpError(403, 'Create your pro profile first')
      filter = { pro_id: pro._id }
    } else {
      filter = { client_id: req.user._id }
    }
    const appts = await col('appointments').find(filter).sort({ created_at: -1 }).toArray()
    res.json(outAll(appts))
  })

  app.post('/appointments', requireUser, async (req, res) => {
    const body = req.body ?? {}
    const ownPro = await proOf(req.user)
    const asPro = Boolean(ownPro) && (!body.pro_id || body.pro_id === ownPro._id) && body.as !== 'client'
    const pro = asPro ? ownPro : await col('pros').findOne({ _id: text(body.pro_id, 60) })
    if (!pro) throw new HttpError(404, 'Professional not found')

    const day = text(body.day, 20)
    const time = normalizeTime(body.time)
    if (!day || !time) throw new HttpError(400, 'Pick a day and time')

    const isBlock = asPro && Boolean(body.is_block)
    const service =
      body.service_id &&
      (await col('services').findOne({ _id: body.service_id, pro_id: pro._id }))

    if (!asPro) {
      if (pro.is_paused) throw new HttpError(409, `${pro.business_name} is not taking bookings right now`)
      if (!service) throw new HttpError(400, 'Choose one of the listed services')
      const clash = await col('appointments').findOne({
        pro_id: pro._id,
        day,
        time,
        status: { $ne: 'Cancelled' },
      })
      if (clash) throw new HttpError(409, 'This slot was just taken. Please pick another time.')
    }

    const status = asPro && STATUSES.includes(body.status) ? body.status : asPro ? 'Confirmed' : 'Pending'
    const clientName = isBlock
      ? 'Blocked'
      : asPro
        ? text(body.client, 120) || 'Walk-in'
        : req.user.full_name

    const appt = {
      _id: newId(),
      pro_id: pro._id,
      client_id: asPro ? null : req.user._id,
      client_name: clientName,
      service_name: service?.name || text(body.service, 120) || 'Service',
      service_id: service?._id || null,
      duration_minutes: service?.duration_minutes || durationMinutes(body.duration_minutes),
      day,
      time,
      // Clients always pay the published price; pros may set their own.
      price: asPro ? Math.max(0, num(body.price)) : num(service?.price),
      status,
      is_block: isBlock,
      notes: text(body.notes, 1000),
      created_at: now(),
    }
    await col('appointments').insertOne(appt)
    if (!isBlock) {
      await ensureClient(pro._id, clientName, asPro ? {} : { email: req.user.email, phone: req.user.phone })
    }
    res.status(201).json(out(appt))
  })

  app.patch('/appointments/:id', requireUser, async (req, res) => {
    const appt = await col('appointments').findOne({ _id: req.params.id })
    if (!appt) throw new HttpError(404, 'Appointment not found')
    const ownPro = await proOf(req.user)
    const isOwnerPro = ownPro?._id === appt.pro_id
    const isClient = appt.client_id && appt.client_id === req.user._id
    const body = req.body ?? {}
    const patch = {}

    if (isOwnerPro) {
      if (body.day !== undefined) patch.day = text(body.day, 20)
      if (body.time !== undefined) {
        patch.time = normalizeTime(body.time)
        if (!patch.time) throw new HttpError(400, 'Times must look like 14:30')
      }
      if (body.price !== undefined) patch.price = Math.max(0, num(body.price))
      if (body.notes !== undefined) patch.notes = text(body.notes, 1000)
      if (body.client_name !== undefined && !appt.client_id) patch.client_name = text(body.client_name, 120)
      if (body.service_name !== undefined) patch.service_name = text(body.service_name, 120)
      if (body.is_block !== undefined) patch.is_block = Boolean(body.is_block)
      if (STATUSES.includes(body.status)) patch.status = body.status
    } else if (isClient) {
      if (body.status !== 'Cancelled') throw new HttpError(403, 'You can only cancel your booking')
      if (!['Pending', 'Confirmed'].includes(appt.status)) {
        throw new HttpError(409, 'This appointment can no longer be cancelled')
      }
      patch.status = 'Cancelled'
    } else {
      throw new HttpError(403, 'Not your appointment')
    }

    await col('appointments').updateOne({ _id: appt._id }, { $set: patch })

    // Completing a visit updates the client's history in the pro's CRM.
    if (patch.status === 'Done' && appt.status !== 'Done' && !appt.is_block) {
      const name = patch.client_name || appt.client_name
      await ensureClient(appt.pro_id, name)
      await col('clients').updateOne(
        { pro_id: appt.pro_id, name },
        {
          $inc: { visits: 1, spent: patch.price ?? appt.price },
          $set: { last_visit: now().slice(0, 10) },
        },
      )
    }
    res.json(out(await col('appointments').findOne({ _id: appt._id })))
  })

  app.delete('/appointments/:id', requirePro, async (req, res) => {
    const result = await col('appointments').deleteOne({ _id: req.params.id, pro_id: req.pro._id })
    if (!result.deletedCount) throw new HttpError(404, 'Appointment not found')
    res.json({ ok: true })
  })

  /* ----------------------------- Portfolio ------------------------------ */

  const portfolioFields = (body) => {
    const images = Array.isArray(body.images)
      ? body.images.map((image) => text(image, IMAGE_MAX)).filter(Boolean).slice(0, 8)
      : undefined
    const patch = {}
    if (body.image !== undefined) patch.image = text(body.image, IMAGE_MAX)
    if (images) patch.images = images
    if (body.caption !== undefined) patch.caption = text(body.caption, 500)
    if (body.album !== undefined) patch.album = text(body.album, 60) || 'All'
    if (body.service !== undefined) patch.service = text(body.service, 120)
    if (body.price !== undefined) patch.price = Math.max(0, num(body.price))
    return patch
  }

  app.get('/portfolio', async (req, res) => {
    const filter = req.query.pro_id ? { pro_id: String(req.query.pro_id) } : {}
    const limit = Math.min(200, Math.max(1, num(req.query.limit, 60)))
    const items = await col('portfolio_items').find(filter).sort({ created_at: -1 }).limit(limit).toArray()
    res.json(outAll(items))
  })

  app.post('/portfolio', requirePro, async (req, res) => {
    const fields = portfolioFields(req.body ?? {})
    if (!fields.image && !fields.images?.length) throw new HttpError(400, 'Add a photo first')
    const item = {
      _id: newId(),
      pro_id: req.pro._id,
      image: fields.image || fields.images[0],
      images: fields.images?.length ? fields.images : [fields.image],
      caption: fields.caption || '',
      album: fields.album || 'All',
      service: fields.service || '',
      price: fields.price ?? 0,
      views: 0,
      saves: 0,
      bookings: 0,
      created_at: now(),
    }
    await col('portfolio_items').insertOne(item)
    res.status(201).json(out(item))
  })

  app.patch('/portfolio/:id', requirePro, async (req, res) => {
    const result = await col('portfolio_items').updateOne(
      { _id: req.params.id, pro_id: req.pro._id },
      { $set: portfolioFields(req.body ?? {}) },
    )
    if (!result.matchedCount) throw new HttpError(404, 'Portfolio item not found')
    res.json(out(await col('portfolio_items').findOne({ _id: req.params.id })))
  })

  app.delete('/portfolio/:id', requirePro, async (req, res) => {
    const result = await col('portfolio_items').deleteOne({ _id: req.params.id, pro_id: req.pro._id })
    if (!result.deletedCount) throw new HttpError(404, 'Portfolio item not found')
    res.json({ ok: true })
  })

  /* ------------------------------ Reviews ------------------------------- */

  app.get('/reviews', async (req, res) => {
    const filter = req.query.pro_id ? { pro_id: String(req.query.pro_id) } : {}
    const reviews = await col('reviews').find(filter).sort({ created_at: -1 }).limit(200).toArray()
    res.json(outAll(reviews))
  })

  app.post('/reviews', requireUser, async (req, res) => {
    const proId = text(req.body?.pro_id, 60)
    const pro = await col('pros').findOne({ _id: proId })
    if (!pro) throw new HttpError(404, 'Professional not found')
    if (pro.user_id === req.user._id) throw new HttpError(403, 'You cannot review your own business')
    const rating = Math.round(num(req.body?.rating, 0))
    if (rating < 1 || rating > 5) throw new HttpError(400, 'Rating must be between 1 and 5')

    const review = {
      _id: newId(),
      pro_id: proId,
      user_id: req.user._id,
      client_name: req.user.full_name,
      rating,
      comment: text(req.body?.comment, 1000),
      created_at: now(),
    }
    await col('reviews').insertOne(review)
    await refreshRating(proId)
    res.status(201).json(out(review))
  })

  /* --------------------------- Clients (CRM) ---------------------------- */

  app.get('/clients', requirePro, async (req, res) => {
    const clients = await col('clients').find({ pro_id: req.pro._id }).sort({ name: 1 }).toArray()
    res.json(outAll(clients))
  })

  app.post('/clients', requirePro, async (req, res) => {
    const name = text(req.body?.name, 120)
    if (!name) throw new HttpError(400, 'Enter the client name')
    await ensureClient(req.pro._id, name)
    const patch = {}
    if (req.body?.phone !== undefined) patch.phone = text(req.body.phone, 40)
    if (req.body?.email !== undefined) patch.email = text(req.body.email, 200) || null
    if (Object.keys(patch).length) {
      await col('clients').updateOne({ pro_id: req.pro._id, name }, { $set: patch })
    }
    res.json(out(await col('clients').findOne({ pro_id: req.pro._id, name })))
  })

  app.get('/notes', requirePro, async (req, res) => {
    res.json(outAll(await col('pro_client_notes').find({ pro_id: req.pro._id }).toArray()))
  })

  app.put('/notes', requirePro, async (req, res) => {
    const clientName = text(req.body?.client_name, 120)
    if (!clientName) throw new HttpError(400, 'Missing client name')
    await col('pro_client_notes').updateOne(
      { pro_id: req.pro._id, client_name: clientName },
      {
        $set: { note: text(req.body?.note, 4000), updated_at: now() },
        $setOnInsert: { _id: newId(), pro_id: req.pro._id, client_name: clientName },
      },
      { upsert: true },
    )
    res.json(out(await col('pro_client_notes').findOne({ pro_id: req.pro._id, client_name: clientName })))
  })

  /* ----------------------------- Finances ------------------------------- */

  app.get('/expenses', requirePro, async (req, res) => {
    const rows = await col('expenses').find({ pro_id: req.pro._id }).sort({ created_at: -1 }).toArray()
    res.json(outAll(rows))
  })

  app.post('/expenses', requirePro, async (req, res) => {
    const label = text(req.body?.label, 120)
    const amount = num(req.body?.amount, NaN)
    if (!label || !Number.isFinite(amount) || amount <= 0) {
      throw new HttpError(400, 'Enter a label and a positive amount')
    }
    const row = { _id: newId(), pro_id: req.pro._id, label, amount, created_at: now() }
    await col('expenses').insertOne(row)
    res.status(201).json(out(row))
  })

  app.delete('/expenses/:id', requirePro, async (req, res) => {
    const result = await col('expenses').deleteOne({ _id: req.params.id, pro_id: req.pro._id })
    if (!result.deletedCount) throw new HttpError(404, 'Expense not found')
    res.json({ ok: true })
  })

  app.get('/payouts', requirePro, async (req, res) => {
    const rows = await col('payouts').find({ pro_id: req.pro._id }).sort({ date: -1 }).toArray()
    res.json(outAll(rows))
  })

  app.post('/payouts', requirePro, async (req, res) => {
    const amount = num(req.body?.amount, NaN)
    if (!Number.isFinite(amount) || amount <= 0) throw new HttpError(400, 'Nothing to pay out')
    const row = {
      _id: newId(),
      pro_id: req.pro._id,
      date: text(req.body?.date, 20) || now().slice(0, 10),
      amount,
      status: 'Processing',
      created_at: now(),
    }
    await col('payouts').insertOne(row)
    res.status(201).json(out(row))
  })

  /* ----------------------------- Favorites ------------------------------ */

  app.get('/favorites', requireUser, async (req, res) => {
    const rows = await col('favorites').find({ user_id: req.user._id }).toArray()
    res.json(rows.map((row) => row.pro_id))
  })

  app.put('/favorites/:proId', requireUser, async (req, res) => {
    if (!(await col('pros').findOne({ _id: req.params.proId }))) {
      throw new HttpError(404, 'Professional not found')
    }
    await col('favorites').updateOne(
      { user_id: req.user._id, pro_id: req.params.proId },
      { $setOnInsert: { _id: newId(), created_at: now() } },
      { upsert: true },
    )
    res.json({ ok: true })
  })

  app.delete('/favorites/:proId', requireUser, async (req, res) => {
    await col('favorites').deleteOne({ user_id: req.user._id, pro_id: req.params.proId })
    res.json({ ok: true })
  })

  /* ----------------------------- Messages ------------------------------- */

  /** Resolves which conversation (pro + client) the signed-in user may access. */
  async function thread(req, source) {
    const proId = text(source.pro_id, 60)
    const ownPro = await proOf(req.user)
    if (ownPro && (!proId || proId === ownPro._id)) {
      const clientName = text(source.client_name, 120)
      if (!clientName) throw new HttpError(400, 'Missing client name')
      return { pro_id: ownPro._id, client_name: clientName, from: 'pro' }
    }
    if (!proId || !(await col('pros').findOne({ _id: proId }))) {
      throw new HttpError(404, 'Professional not found')
    }
    return { pro_id: proId, client_name: req.user.full_name, from: 'client' }
  }

  app.get('/messages', requireUser, async (req, res) => {
    const { pro_id, client_name } = await thread(req, req.query)
    const rows = await col('messages')
      .find({ pro_id, client_name })
      .sort({ created_at: 1 })
      .limit(500)
      .toArray()
    res.json(outAll(rows))
  })

  app.post('/messages', requireUser, async (req, res) => {
    const { pro_id, client_name, from } = await thread(req, req.body ?? {})
    const body = text(req.body?.text, 2000)
    if (!body) throw new HttpError(400, 'Type a message first')
    const row = {
      _id: newId(),
      pro_id,
      client_name,
      client_id: from === 'client' ? req.user._id : null,
      sender: from,
      text: body,
      created_at: now(),
    }
    await col('messages').insertOne(row)
    res.status(201).json(out(row))
  })

  /** Latest message per conversation, for an inbox. */
  app.get('/messages/threads', requireUser, async (req, res) => {
    const ownPro = await proOf(req.user)
    const match =
      req.query.scope === 'pro' && ownPro
        ? { pro_id: ownPro._id }
        : { client_name: req.user.full_name }
    const rows = await col('messages')
      .aggregate([
        { $match: match },
        { $sort: { created_at: -1 } },
        {
          $group: {
            _id: { pro_id: '$pro_id', client_name: '$client_name' },
            last: { $first: '$$ROOT' },
          },
        },
        { $replaceRoot: { newRoot: '$last' } },
        { $sort: { created_at: -1 } },
      ])
      .toArray()
    res.json(outAll(rows))
  })

  /* ------------------------------ Errors -------------------------------- */

  app.use((_req, _res, next) => next(new HttpError(404, 'Not found')))

  // eslint-disable-next-line no-unused-vars
  app.use((error, _req, res, _next) => {
    if (error?.type === 'entity.too.large') {
      return res.status(413).json({ error: 'That file is too large' })
    }
    const status = error instanceof HttpError ? error.status : 500
    if (status === 500) console.error('[ravoo-api]', error)
    res.status(status).json({ error: status === 500 ? 'Server error' : error.message })
  })

  return app
}
