/**
 * Resets the demo data in MongoDB.
 *
 *   npm run seed
 *
 * Creates five Tunisian pros (each with a login), a demo client, services,
 * working hours, portfolio, reviews, CRM clients, notes, finances and a week
 * of appointments. Accounts and bookings created in the app by other users
 * are left untouched.
 */
import bcrypt from 'bcryptjs'

import { defaultHours } from './app.js'
import { col, connect, disconnect, newId } from './db.js'

export const DEMO_PASSWORD = 'ravoo123'

const SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const monday = (() => {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7))
  return date
})()
/** "Mon 7" label for this week's day at `offset` (0 = Monday). */
const dayLabel = (offset) => {
  const date = new Date(monday)
  date.setDate(date.getDate() + offset)
  return `${SHORT[offset]} ${date.getDate()}`
}
const daysAgo = (days) => {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return date.toISOString().slice(0, 10)
}

const img = (id, w = 700) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=85`

const PROS = [
  {
    _id: '11111111-1111-1111-1111-111111111111',
    email: 'sami@ravoo.tn',
    slug: 'sami-barber',
    business_name: 'Sami Barber Studio',
    owner_name: 'Sami Ben Ali',
    phone: '+216 20 111 222',
    profession: 'Barber',
    bio: 'Master barber specializing in precision skin fades, beard sculpting, and modern classic cuts.',
    address: '14 Avenue Habib Bourguiba, Tunis',
    city: 'Tunis',
    latitude: 36.8065,
    longitude: 10.1815,
    buffer_minutes: 15,
    avatar_url: img('1598524374912-6b0b0bab43dd', 500),
    cover_url: img('1503951914875-452162b0f3f1', 1200),
    services: [
      ['Signature fade', 45, 35],
      ['Haircut + beard', 60, 50],
      ['Beard sculpt', 30, 25],
    ],
    portfolio: [
      ['1635273051937-a0ddef9573b6', 'Clean skin fade with a soft blend.', 'Fades', 'Signature fade', 35, 420, 38, 6],
      ['1647140655214-e4a2d914971f', 'Classic cut, modern finish.', 'Fades', 'Haircut + beard', 50, 530, 52, 8],
      ['1503951914875-452162b0f3f1', 'Fresh texture and sharp detail.', 'Beard', 'Beard sculpt', 25, 610, 64, 9],
      ['1598524374912-6b0b0bab43dd', 'A timeless cut for every day.', 'Classic', 'Signature fade', 35, 380, 31, 4],
    ],
    reviews: [
      ['Youssef M.', 5, 'Best fade in Tunis. Sami really listens and the result is always sharp.'],
      ['Karim B.', 5, 'Consistent, fast and friendly. My go-to every three weeks.'],
      ['Malek S.', 4, 'Great cut and very careful with sensitive skin.'],
    ],
    clients: [
      ['Youssef M.', '+216 98 112 334', 'youssef@example.com', 14, 520, 7],
      ['Karim B.', '+216 55 410 220', null, 6, 260, 21],
      ['Malek S.', '+216 22 908 117', null, 0, 0, null],
      ['Mehdi Ben Salem', '+216 50 300 412', 'mehdi@example.com', 9, 380, 10],
      ['Amine K.', '+216 97 640 218', null, 4, 140, 74],
      ['Rami H.', '+216 29 551 806', null, 3, 105, 88],
      ['Nader T.', '+216 93 220 471', null, 2, 60, 30],
      ['Leila Ben Salem', '+216 22 345 678', 'leila@ravoo.tn', 2, 85, 15],
    ],
    notes: [
      ['Youssef M.', 'Low skin fade, #1 on the sides. Prefers matte wax.'],
      ['Malek S.', 'Sensitive skin: use the hypoallergenic aftershave.'],
      ['Mehdi Ben Salem', 'Books every other Thursday. Likes a sharp part.'],
    ],
    expenses: [
      ['Products & supplies', 120],
      ['Shop rent', 650],
      ['Marketing', 80],
    ],
    payouts: [
      [7, 2410],
      [14, 2185],
    ],
  },
  {
    _id: '22222222-2222-2222-2222-222222222222',
    email: 'ines@ravoo.tn',
    slug: 'ines-onglerie',
    business_name: 'Ines Onglerie',
    owner_name: 'Ines Trabelsi',
    phone: '+216 22 333 444',
    profession: 'Onglerie',
    bio: 'Nail artist focused on clean structure, chrome finishes and long-lasting gel sets.',
    address: '12 Rue de la Liberté, La Marsa',
    city: 'La Marsa',
    latitude: 36.8782,
    longitude: 10.3247,
    buffer_minutes: 10,
    avatar_url: img('1522337660859-02fbefca4702', 500),
    cover_url: img('1604654894610-df63bc536371', 1200),
    services: [
      ['Classic manicure', 40, 30],
      ['Chrome gel set', 75, 55],
      ['Spa pedicure', 50, 40],
    ],
    portfolio: [
      ['1522337660859-02fbefca4702', 'Soft almond shape with a milky base.', 'Nails', 'Classic manicure', 30, 290, 24, 3],
      ['1604654894610-df63bc536371', 'Chrome finish that catches the light.', 'Nails', 'Chrome gel set', 55, 510, 49, 7],
    ],
    reviews: [
      ['Leila B.', 5, 'The chrome set lasted almost four weeks. Beautiful work.'],
      ['Sarra K.', 5, 'Precise and gentle. The studio is calm and spotless.'],
    ],
    clients: [
      ['Leila Ben Salem', '+216 22 345 678', 'leila@ravoo.tn', 8, 340, 12],
      ['Sarra K.', '+216 24 778 901', null, 5, 210, 40],
    ],
    notes: [['Leila Ben Salem', 'Prefers almond shape and a milky base. No dark colours.']],
  },
  {
    _id: '33333333-3333-3333-3333-333333333333',
    email: 'mehdi@ravoo.tn',
    slug: 'barber-house-tunis',
    business_name: 'Barber House Tunis',
    owner_name: 'Mehdi Khelifi',
    phone: '+216 24 555 666',
    profession: 'Barber',
    bio: 'A modern barbershop in the city centre. Walk-ins welcome, appointments preferred.',
    address: '8 Rue du Caire, Centre Urbain Nord, Tunis',
    city: 'Tunis',
    latitude: 36.8451,
    longitude: 10.2062,
    buffer_minutes: 10,
    avatar_url: img('1621605815971-fbc98d665033', 500),
    cover_url: img('1585747860715-2ba37e788b70', 1200),
    services: [
      ['Skin fade', 40, 28],
      ['Cut & beard', 55, 45],
    ],
    portfolio: [
      ['1621605815971-fbc98d665033', 'Sharp line-up, clean neck.', 'Fades', 'Skin fade', 28, 340, 27, 5],
      ['1585747860715-2ba37e788b70', 'A full grooming reset.', 'Beard', 'Cut & beard', 45, 280, 21, 2],
    ],
    reviews: [
      ['Amine K.', 5, 'Walked in, got a perfect skin fade. Zero fuss.'],
      ['Nader T.', 4, 'Good energy and a clean line-up.'],
    ],
    clients: [['Sofiane R.', '+216 51 226 780', null, 11, 395, 5]],
    notes: [['Sofiane R.', 'Number 2 on top, taper the neckline.']],
  },
  {
    _id: '44444444-4444-4444-4444-444444444444',
    email: 'nour@ravoo.tn',
    slug: 'nails-by-nour',
    business_name: 'Nails by Nour',
    owner_name: 'Nour Ben Youssef',
    phone: '+216 26 777 888',
    profession: 'Onglerie',
    bio: 'Soft gel extensions, nail art and spa pedicures in a calm private studio.',
    address: '3 Rue de Carthage, Carthage',
    city: 'Carthage',
    latitude: 36.8528,
    longitude: 10.3233,
    buffer_minutes: 5,
    avatar_url: img('1607779097040-26e80aa78e66', 500),
    cover_url: img('1610992015732-2449b76344bc', 1200),
    services: [
      ['Nail art set', 70, 45],
      ['Gel extensions', 90, 65],
    ],
    portfolio: [
      ['1607779097040-26e80aa78e66', 'Minimal art, maximum shine.', 'Nails', 'Nail art set', 45, 260, 22, 3],
      ['1610992015732-2449b76344bc', 'Long gel extensions with a natural finish.', 'Nails', 'Gel extensions', 65, 390, 35, 6],
    ],
    reviews: [['Meriem R.', 5, 'Nour takes her time and the finish is flawless.']],
    clients: [['Meriem R.', '+216 27 330 654', null, 6, 270, 18]],
  },
  {
    _id: '55555555-5555-5555-5555-555555555555',
    email: 'karim@ravoo.tn',
    slug: 'the-gentlemen-club',
    business_name: 'The Gentlemen Club',
    owner_name: 'Karim Mansour',
    phone: '+216 28 999 000',
    profession: 'Barber',
    bio: 'Classic grooming, hot towel shaves and tailored cuts for men.',
    address: '21 Avenue de la République, La Marsa',
    city: 'La Marsa',
    latitude: 36.8841,
    longitude: 10.3259,
    buffer_minutes: 15,
    avatar_url: img('1503443207922-dff7d543fd0e', 500),
    cover_url: img('1512690459411-b9245aed614b', 1200),
    services: [
      ['Gentleman cut', 45, 40],
      ['Hot towel shave', 35, 30],
      ['Cut + shave', 70, 60],
    ],
    portfolio: [
      ['1503443207922-dff7d543fd0e', 'Old-school shape, new-school finish.', 'Classic', 'Gentleman cut', 40, 470, 41, 6],
      ['1512690459411-b9245aed614b', 'Hot towel, straight razor, zero rush.', 'Beard', 'Hot towel shave', 30, 320, 26, 4],
    ],
    reviews: [['Mehdi B.', 5, 'The hot towel shave is worth the trip alone.']],
    clients: [['Mehdi B.', '+216 99 441 208', null, 7, 310, 9]],
  },
]

const CLIENT = {
  _id: 'cccccccc-0000-0000-0000-000000000001',
  email: 'leila@ravoo.tn',
  full_name: 'Leila Ben Salem',
  phone: '+216 22 345 678',
}

// [pro index, client, service, day offset, time, status, note, is_block, client user?]
const APPOINTMENTS = [
  [0, 'Youssef M.', 'Signature fade', 0, '09:30', 'Done'],
  [0, 'Karim B.', 'Haircut + beard', 0, '11:00', 'Done'],
  [0, 'Amine K.', 'Signature fade', 0, '16:00', 'No-show'],
  [0, 'Youssef M.', 'Signature fade', 1, '09:00', 'Done'],
  [0, 'Karim B.', 'Haircut + beard', 1, '10:00', 'In progress'],
  [0, 'Malek S.', 'Beard sculpt', 1, '11:30', 'Confirmed', 'First visit, sensitive skin'],
  [0, 'Blocked', 'Lunch break', 1, '13:00', 'Confirmed', null, true],
  [0, 'Mehdi Ben Salem', 'Haircut + beard', 1, '14:30', 'Pending'],
  [0, 'Nader T.', 'Signature fade', 1, '16:00', 'Confirmed'],
  [0, 'Sofiane R.', 'Signature fade', 2, '10:30', 'Pending'],
  [0, 'Youssef M.', 'Beard sculpt', 2, '15:00', 'Confirmed'],
  [0, 'Karim B.', 'Signature fade', 3, '09:30', 'Confirmed'],
  [0, 'Mehdi Ben Salem', 'Haircut + beard', 3, '12:00', 'Confirmed'],
  [0, 'Leila Ben Salem', 'Beard sculpt', 3, '17:30', 'Pending', 'Gift for my brother', false, true],
  [0, 'Nader T.', 'Beard sculpt', 4, '17:00', 'Confirmed'],
  [0, 'Amine K.', 'Haircut + beard', 5, '10:00', 'Confirmed'],
  [0, 'Malek S.', 'Signature fade', 5, '14:00', 'Confirmed'],
  [1, 'Leila Ben Salem', 'Chrome gel set', 1, '15:00', 'Done', null, false, true],
  [1, 'Leila Ben Salem', 'Spa pedicure', 4, '11:00', 'Confirmed', null, false, true],
  [1, 'Sarra K.', 'Classic manicure', 3, '11:00', 'Pending'],
  [2, 'Sofiane R.', 'Skin fade', 2, '14:00', 'Confirmed'],
  [3, 'Meriem R.', 'Nail art set', 4, '10:00', 'Confirmed'],
  [4, 'Mehdi B.', 'Hot towel shave', 5, '12:00', 'Confirmed'],
]

export async function seed() {
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10)
  const created_at = new Date().toISOString()
  const proIds = PROS.map((pro) => pro._id)
  const userIds = [...PROS.map((_, i) => `uuuuuuuu-0000-0000-0000-00000000000${i + 1}`), CLIENT._id]

  // Remove previous demo rows only.
  await Promise.all([
    col('users').deleteMany({ $or: [{ _id: { $in: userIds } }, { email: { $in: [...PROS.map((p) => p.email), CLIENT.email] } }] }),
    col('pros').deleteMany({ _id: { $in: proIds } }),
    ...['services', 'working_hours', 'portfolio_items', 'reviews', 'clients', 'pro_client_notes', 'expenses', 'payouts', 'appointments', 'messages'].map(
      (name) => col(name).deleteMany({ pro_id: { $in: proIds } }),
    ),
    col('favorites').deleteMany({ user_id: CLIENT._id }),
  ])

  await col('users').insertOne({
    ...CLIENT,
    password_hash: hash,
    role: 'client',
    created_at,
  })

  const serviceIds = {}
  for (const [index, pro] of PROS.entries()) {
    const userId = userIds[index]
    await col('users').insertOne({
      _id: userId,
      email: pro.email,
      password_hash: hash,
      full_name: pro.owner_name,
      phone: pro.phone,
      role: 'pro',
      created_at,
    })

    const { email: _email, services, portfolio, reviews, clients, notes, expenses, payouts, ...fields } = pro
    await col('pros').insertOne({
      ...fields,
      user_id: userId,
      is_paused: false,
      rating: 0,
      review_count: 0,
      created_at,
    })
    await col('working_hours').insertMany(defaultHours(pro._id))

    await col('services').insertMany(
      services.map(([name, minutes, price]) => {
        const _id = newId()
        serviceIds[`${index}:${name}`] = { _id, minutes, price }
        return { _id, pro_id: pro._id, name, duration: `${minutes} min`, duration_minutes: minutes, price, is_active: true, created_at }
      }),
    )

    await col('portfolio_items').insertMany(
      portfolio.map(([photo, caption, album, service, price, views, saves, bookings], n) => ({
        _id: newId(),
        pro_id: pro._id,
        image: img(photo),
        images: [img(photo)],
        caption,
        album,
        service,
        price,
        views,
        saves,
        bookings,
        created_at: new Date(Date.now() - n * 86_400_000).toISOString(),
      })),
    )

    await col('reviews').insertMany(
      reviews.map(([client_name, rating, comment], n) => ({
        _id: newId(),
        pro_id: pro._id,
        user_id: null,
        client_name,
        rating,
        comment,
        created_at: new Date(Date.now() - (n + 1) * 3 * 86_400_000).toISOString(),
      })),
    )
    const avg = reviews.reduce((sum, [, rating]) => sum + rating, 0) / reviews.length
    await col('pros').updateOne(
      { _id: pro._id },
      { $set: { rating: Math.round(avg * 100) / 100, review_count: reviews.length } },
    )

    await col('clients').insertMany(
      clients.map(([name, phone, email, visits, spent, last]) => ({
        _id: newId(),
        pro_id: pro._id,
        name,
        phone,
        email,
        visits,
        spent,
        last_visit: last === null ? null : daysAgo(last),
        created_at,
      })),
    )

    if (notes?.length) {
      await col('pro_client_notes').insertMany(
        notes.map(([client_name, note]) => ({ _id: newId(), pro_id: pro._id, client_name, note, updated_at: created_at })),
      )
    }
    if (expenses?.length) {
      await col('expenses').insertMany(
        expenses.map(([label, amount]) => ({ _id: newId(), pro_id: pro._id, label, amount, created_at })),
      )
    }
    if (payouts?.length) {
      await col('payouts').insertMany(
        payouts.map(([days, amount]) => ({ _id: newId(), pro_id: pro._id, date: daysAgo(days), amount, status: 'Paid', created_at })),
      )
    }
  }

  await col('appointments').insertMany(
    APPOINTMENTS.map(([proIndex, client, service, offset, time, status, note, isBlock, isDemoClient], n) => {
      const svc = serviceIds[`${proIndex}:${service}`]
      return {
        _id: newId(),
        pro_id: PROS[proIndex]._id,
        client_id: isDemoClient ? CLIENT._id : null,
        client_name: client,
        service_name: service,
        service_id: svc?._id ?? null,
        duration_minutes: svc?.minutes ?? 60,
        day: dayLabel(offset),
        time,
        price: isBlock ? 0 : svc?.price ?? 0,
        status,
        is_block: Boolean(isBlock),
        notes: note || '',
        created_at: new Date(Date.now() - n * 60_000).toISOString(),
      }
    }),
  )

  await col('favorites').insertOne({ _id: newId(), user_id: CLIENT._id, pro_id: PROS[1]._id, created_at })
  await col('messages').insertMany([
    { _id: newId(), pro_id: PROS[1]._id, client_name: CLIENT.full_name, client_id: CLIENT._id, sender: 'client', text: 'Hi Ines! Can I bring a photo for inspiration?', created_at: new Date(Date.now() - 7_200_000).toISOString() },
    { _id: newId(), pro_id: PROS[1]._id, client_name: CLIENT.full_name, client_id: null, sender: 'pro', text: 'Of course, see you Friday! 💅', created_at: new Date(Date.now() - 7_000_000).toISOString() },
  ])
}

const isMain = process.argv[1]?.replace(/\\/g, '/').endsWith('src/seed.js')
if (isMain) {
  try {
    await connect()
    await seed()
    console.log('[ravoo-seed] Demo data ready.')
    console.log(`  Pro login:    sami@ravoo.tn / ${DEMO_PASSWORD}`)
    console.log(`  Client login: leila@ravoo.tn / ${DEMO_PASSWORD}`)
  } catch (error) {
    console.error('[ravoo-seed] failed:', error)
    process.exitCode = 1
  } finally {
    await disconnect()
  }
}
