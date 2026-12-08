// Integration tests against a throwaway database (MONGODB_DB=ravoo_test).
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

process.env.MONGODB_DB = 'ravoo_test'

const { createApp, normalizeTime } = await import('../src/app.js')
const { col, connect, disconnect } = await import('../src/db.js')
const { seed, DEMO_PASSWORD } = await import('../src/seed.js')

const SAMI = '11111111-1111-1111-1111-111111111111'
let server
let base

async function call(method, path, { token, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await res.json().catch(() => null)
  return { status: res.status, data }
}

const login = async (email) =>
  (await call('POST', '/auth/login', { body: { email, password: DEMO_PASSWORD } })).data.token

before(async () => {
  const db = await connect()
  await db.dropDatabase()
  await disconnect()
  await connect()
  await seed()
  server = createApp().listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  base = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  server?.close()
  await disconnect()
})

describe('helpers', () => {
  it('normalizes times to 24h', () => {
    assert.equal(normalizeTime('9:30 AM'), '09:30')
    assert.equal(normalizeTime('12:00 PM'), '12:00')
    assert.equal(normalizeTime('12:15 AM'), '00:15')
    assert.equal(normalizeTime('16:00:00'), '16:00')
    assert.equal(normalizeTime('nope'), '')
  })
})

describe('auth', () => {
  it('signs up, logs in and reads the profile', async () => {
    const signup = await call('POST', '/auth/signup', {
      body: { email: 'New@Test.tn', password: 'secret1', full_name: 'New User' },
    })
    assert.equal(signup.status, 201)
    assert.equal(signup.data.user.email, 'new@test.tn')

    const dup = await call('POST', '/auth/signup', {
      body: { email: 'new@test.tn', password: 'secret1', full_name: 'Again' },
    })
    assert.equal(dup.status, 409)

    const bad = await call('POST', '/auth/login', { body: { email: 'new@test.tn', password: 'wrong' } })
    assert.equal(bad.status, 401)

    const me = await call('GET', '/auth/me', { token: signup.data.token })
    assert.equal(me.data.user.fullName, 'New User')
    assert.equal(me.data.pro, null)
  })

  it('saves sanitized client preferences', async () => {
    const token = await login('leila@ravoo.tn')
    const res = await call('PATCH', '/auth/me', {
      token,
      body: {
        phone: '+216 11 222 333',
        preferences: {
          addresses: [{ label: 'Home', address: '1 Rue X', note: '' }],
          payments: [{ brand: 'Visa', last4: '4242424242424242', expiry: '12/29' }],
          language: 'FR',
          evil: 'ignored',
        },
      },
    })
    assert.equal(res.status, 200)
    assert.equal(res.data.user.phone, '+216 11 222 333')
    assert.equal(res.data.user.preferences.addresses[0].label, 'Home')
    assert.equal(res.data.user.preferences.payments[0].last4, '4242', 'never stores full card numbers')
    assert.equal(res.data.user.preferences.language, 'FR')
    assert.equal(res.data.user.preferences.evil, undefined)
  })

  it('rejects protected routes without a token', async () => {
    assert.equal((await call('GET', '/appointments')).status, 401)
    assert.equal((await call('GET', '/expenses')).status, 401)
  })
})

describe('public catalogue', () => {
  it('lists pros with services, hours, portfolio and reviews', async () => {
    const pros = await call('GET', '/pros')
    assert.equal(pros.data.length, 5)
    assert.ok(pros.data[0].rating >= pros.data[4].rating)

    const sami = await call('GET', '/pros/sami-barber')
    assert.equal(sami.data.id, SAMI)
    assert.equal((await call('GET', `/pros/${SAMI}/services`)).data.length, 3)
    assert.equal((await call('GET', `/pros/${SAMI}/hours`)).data.length, 7)
    assert.equal((await call('GET', `/portfolio?pro_id=${SAMI}`)).data.length, 4)
    assert.equal((await call('GET', `/reviews?pro_id=${SAMI}`)).data.length, 3)
    assert.equal((await call('GET', '/pros/does-not-exist')).status, 404)
  })

  it('busy slots never leak client names', async () => {
    const busy = await call('GET', `/pros/${SAMI}/busy`)
    assert.ok(busy.data.length > 0)
    assert.equal(busy.data[0].client_name, undefined)
  })
})

describe('booking flow', () => {
  it('client books, pro confirms, completes, CRM updates', async () => {
    const client = await login('leila@ravoo.tn')
    const pro = await login('sami@ravoo.tn')
    const [service] = (await call('GET', `/pros/${SAMI}/services`)).data

    const booked = await call('POST', '/appointments', {
      token: client,
      body: { pro_id: SAMI, service_id: service.id, day: 'Sat 99', time: '6:30 PM', price: 1 },
    })
    assert.equal(booked.status, 201)
    assert.equal(booked.data.time, '18:30')
    assert.equal(booked.data.status, 'Pending')
    assert.equal(booked.data.price, service.price, 'client cannot change the price')
    assert.equal(booked.data.client_name, 'Leila Ben Salem')

    const clash = await call('POST', '/appointments', {
      token: client,
      body: { pro_id: SAMI, service_id: service.id, day: 'Sat 99', time: '18:30' },
    })
    assert.equal(clash.status, 409)

    const mine = await call('GET', '/appointments', { token: client })
    assert.ok(mine.data.every((appt) => appt.client_id === booked.data.client_id))
    assert.ok(mine.data.some((appt) => appt.id === booked.data.id))

    // Client may not confirm their own booking.
    const forbidden = await call('PATCH', `/appointments/${booked.data.id}`, {
      token: client,
      body: { status: 'Confirmed' },
    })
    assert.equal(forbidden.status, 403)

    const before = (await call('GET', '/clients', { token: pro })).data.find((c) => c.name === 'Leila Ben Salem')
    for (const status of ['Confirmed', 'In progress', 'Done']) {
      const res = await call('PATCH', `/appointments/${booked.data.id}`, { token: pro, body: { status } })
      assert.equal(res.data.status, status)
    }
    const afterDone = (await call('GET', '/clients', { token: pro })).data.find((c) => c.name === 'Leila Ben Salem')
    assert.equal(afterDone.visits, before.visits + 1)
    assert.equal(afterDone.spent, before.spent + service.price)
  })

  it('client can cancel a pending booking but other pros cannot touch it', async () => {
    const client = await login('leila@ravoo.tn')
    const otherPro = await login('ines@ravoo.tn')
    const [service] = (await call('GET', `/pros/${SAMI}/services`)).data
    const booked = await call('POST', '/appointments', {
      token: client,
      body: { pro_id: SAMI, service_id: service.id, day: 'Sun 98', time: '10:00' },
    })
    const stranger = await call('PATCH', `/appointments/${booked.data.id}`, {
      token: otherPro,
      body: { status: 'Done' },
    })
    assert.equal(stranger.status, 403)
    const cancel = await call('PATCH', `/appointments/${booked.data.id}`, {
      token: client,
      body: { status: 'Cancelled' },
    })
    assert.equal(cancel.data.status, 'Cancelled')
  })

  it('paused pros refuse new bookings', async () => {
    const pro = await login('karim@ravoo.tn')
    const client = await login('leila@ravoo.tn')
    const me = (await call('GET', '/pros/me', { token: pro })).data
    await call('PATCH', '/pros/me', { token: pro, body: { is_paused: true } })
    const [service] = (await call('GET', `/pros/${me.id}/services`)).data
    const res = await call('POST', '/appointments', {
      token: client,
      body: { pro_id: me.id, service_id: service.id, day: 'Mon 97', time: '10:00' },
    })
    assert.equal(res.status, 409)
    await call('PATCH', '/pros/me', { token: pro, body: { is_paused: false } })
  })
})

describe('pro workspace', () => {
  it('each pro only sees their own data', async () => {
    const sami = await login('sami@ravoo.tn')
    const ines = await login('ines@ravoo.tn')
    const samiAppts = (await call('GET', '/appointments?scope=pro', { token: sami })).data
    const inesAppts = (await call('GET', '/appointments?scope=pro', { token: ines })).data
    assert.ok(samiAppts.every((appt) => appt.pro_id === SAMI))
    assert.ok(inesAppts.every((appt) => appt.pro_id !== SAMI))
    assert.equal((await call('GET', '/expenses', { token: ines })).data.length, 0)
    assert.equal((await call('GET', '/expenses', { token: sami })).data.length, 3)
  })

  it('new user creates a pro profile with services and default hours', async () => {
    const { data } = await call('POST', '/auth/signup', {
      body: { email: 'pro@test.tn', password: 'secret1', full_name: 'Aziz Pro', role: 'pro' },
    })
    const created = await call('POST', '/pros/me', {
      token: data.token,
      body: {
        business_name: 'Sami Barber',
        profession: 'Barber',
        address: '1 Rue Test, Sousse',
        portfolio_image: 'data:image/png;base64,AAAA',
        services: [{ name: 'Cut', duration: '30 min', price: 20 }],
      },
    })
    assert.equal(created.status, 201)
    const folio = await call('GET', `/portfolio?pro_id=${created.data.id}`)
    assert.equal(folio.data.length, 1)
    assert.equal(folio.data[0].service, 'Cut')
    const me = await call('GET', '/auth/me', { token: data.token })
    assert.equal(me.data.user.role, 'pro')
    assert.equal(me.data.pro.id, created.data.id)
    assert.equal(created.data.slug, 'sami-barber-2', 'slug stays unique')
    assert.equal(created.data.city, 'Sousse')
    assert.equal((await call('GET', `/pros/${created.data.id}/hours`)).data.length, 7)

    const again = await call('POST', '/pros/me', { token: data.token, body: { business_name: 'X' } })
    assert.equal(again.status, 409)

    const services = await call('PUT', '/pros/me/services', {
      token: data.token,
      body: [{ name: 'Cut', duration: '45 min', price: 25 }, { name: 'Shave', duration: '20 min', price: 15 }],
    })
    assert.equal(services.data.length, 2)
    assert.equal(services.data[0].duration_minutes, 20)

    const hours = await call('PUT', '/pros/me/hours', {
      token: data.token,
      body: [{ day_of_week: 1, start_time: '19:00', end_time: '09:00', is_enabled: true }],
    })
    assert.equal(hours.status, 400)
  })

  it('portfolio, notes, expenses and payouts round-trip', async () => {
    const pro = await login('nour@ravoo.tn')
    const item = await call('POST', '/portfolio', {
      token: pro,
      body: { image: 'data:image/png;base64,AAAA', caption: 'Test', price: 10 },
    })
    assert.equal(item.status, 201)
    const edited = await call('PATCH', `/portfolio/${item.data.id}`, { token: pro, body: { caption: 'Edited' } })
    assert.equal(edited.data.caption, 'Edited')
    const sami = await login('sami@ravoo.tn')
    assert.equal((await call('DELETE', `/portfolio/${item.data.id}`, { token: sami })).status, 404)
    assert.equal((await call('DELETE', `/portfolio/${item.data.id}`, { token: pro })).status, 200)

    const note = await call('PUT', '/notes', { token: pro, body: { client_name: 'Meriem R.', note: 'Loves pastel' } })
    assert.equal(note.data.note, 'Loves pastel')

    const expense = await call('POST', '/expenses', { token: pro, body: { label: 'Gel', amount: 42 } })
    assert.equal(expense.status, 201)
    assert.equal((await call('POST', '/expenses', { token: pro, body: { label: 'Bad', amount: -1 } })).status, 400)
    assert.equal((await call('DELETE', `/expenses/${expense.data.id}`, { token: pro })).status, 200)

    const payout = await call('POST', '/payouts', { token: pro, body: { amount: 100 } })
    assert.equal(payout.data.status, 'Processing')
  })
})

describe('reviews, favorites and messages', () => {
  it('reviews update the pro rating', async () => {
    const client = await login('leila@ravoo.tn')
    const proId = '44444444-4444-4444-4444-444444444444'
    const res = await call('POST', '/reviews', {
      token: client,
      body: { pro_id: proId, rating: 3, comment: 'Ok' },
    })
    assert.equal(res.status, 201)
    const pro = (await call('GET', `/pros/${proId}`)).data
    assert.equal(pro.review_count, 2)
    assert.equal(pro.rating, 4)

    const nour = await login('nour@ravoo.tn')
    const self = await call('POST', '/reviews', { token: nour, body: { pro_id: proId, rating: 5 } })
    assert.equal(self.status, 403)
  })

  it('favorites persist per user', async () => {
    const client = await login('leila@ravoo.tn')
    await call('PUT', `/favorites/${SAMI}`, { token: client })
    await call('PUT', `/favorites/${SAMI}`, { token: client })
    let favs = (await call('GET', '/favorites', { token: client })).data
    assert.ok(favs.includes(SAMI))
    assert.equal(favs.filter((id) => id === SAMI).length, 1)
    await call('DELETE', `/favorites/${SAMI}`, { token: client })
    favs = (await call('GET', '/favorites', { token: client })).data
    assert.ok(!favs.includes(SAMI))
  })

  it('client and pro share one conversation', async () => {
    const client = await login('leila@ravoo.tn')
    const pro = await login('sami@ravoo.tn')
    await call('POST', '/messages', { token: client, body: { pro_id: SAMI, text: 'Hello Sami' } })
    await call('POST', '/messages', {
      token: pro,
      body: { client_name: 'Leila Ben Salem', text: 'Hi Leila!' },
    })
    const clientView = (await call('GET', `/messages?pro_id=${SAMI}`, { token: client })).data
    const proView = (await call('GET', '/messages?client_name=Leila%20Ben%20Salem', { token: pro })).data
    assert.deepEqual(clientView.map((m) => m.text), ['Hello Sami', 'Hi Leila!'])
    assert.deepEqual(proView.map((m) => m.sender), ['client', 'pro'])

    const threads = (await call('GET', '/messages/threads?scope=pro', { token: pro })).data
    assert.equal(threads[0].text, 'Hi Leila!')
  })
})
