import { http } from './http'
import type {
  Appt,
  ApptStatus,
  BusySlot,
  ClientNote,
  ClientRecord,
  Expense,
  Message,
  Payout,
  PortfolioItem,
  Pro,
  Review,
  Service,
  WorkingHours,
} from './types'

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Server ids are UUIDs; anything else is an unsaved, local-only row. */
export const isUuid = (value: unknown): value is string =>
  typeof value === 'string' && UUID_RE.test(value)

function logError(scope: string, error: unknown) {
  console.warn(`[Ravoo] ${scope} failed:`, error)
}

const errorText = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback

function number(value: unknown, fallback = 0) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

/** Runs a request and returns `fallback` (after logging) when it fails. */
async function safe<T>(scope: string, fallback: T, run: () => Promise<T>): Promise<T> {
  try {
    return await run()
  } catch (error) {
    logError(scope, error)
    return fallback
  }
}

/* -------------------------------------------------------------------------- */
/*  Pros                                                                      */
/* -------------------------------------------------------------------------- */

function mapPro(row: any): Pro {
  return {
    ...row,
    rating: number(row.rating),
    review_count: number(row.review_count),
    is_paused: Boolean(row.is_paused),
  }
}

export const fetchPros = () =>
  safe('fetchPros', [] as Pro[], async () =>
    (await http<any[]>('GET', '/pros')).map(mapPro),
  )

export const fetchProProfile = (slug: string) =>
  safe('fetchProProfile', null as Pro | null, async () =>
    mapPro(await http('GET', `/pros/${encodeURIComponent(slug)}`)),
  )

/** The signed-in user's own business, or null. */
export const fetchMyPro = () =>
  safe('fetchMyPro', null as Pro | null, async () => {
    const row = await http<any>('GET', '/pros/me')
    return row ? mapPro(row) : null
  })

export type NewProInput = {
  business_name: string
  owner_name?: string
  profession: string
  address: string
  phone?: string
  bio?: string
  avatar_url?: string
  /** Optional first portfolio photo (data URI or URL). */
  portfolio_image?: string
  services: { name: string; duration: string; price: number }[]
}

export async function createMyPro(
  input: NewProInput,
): Promise<{ pro: Pro | null; error: string | null }> {
  try {
    return { pro: mapPro(await http('POST', '/pros/me', input)), error: null }
  } catch (error) {
    logError('createMyPro', error)
    return { pro: null, error: errorText(error, 'Could not create your profile') }
  }
}

export const updateMyPro = (patch: Partial<Pro>) =>
  safe('updateMyPro', null as Pro | null, async () =>
    mapPro(await http('PATCH', '/pros/me', patch)),
  )

/* -------------------------------------------------------------------------- */
/*  Services                                                                  */
/* -------------------------------------------------------------------------- */

const mapService = (item: any): Service => ({
  id: item.id,
  pro_id: item.pro_id,
  name: item.name,
  duration: item.duration || `${item.duration_minutes || 30} min`,
  duration_minutes: number(item.duration_minutes, 30),
  price: number(item.price),
  is_active: item.is_active,
})

export const fetchServices = (proId: string) =>
  safe('fetchServices', [] as Service[], async () =>
    (await http<any[]>('GET', `/pros/${proId}/services`)).map(mapService),
  )

export async function saveMyServices(
  services: Service[],
): Promise<{ ok: boolean; services?: Service[]; error?: string }> {
  try {
    const rows = await http<any[]>(
      'PUT',
      '/pros/me/services',
      services.map((service) => ({
        id: isUuid(service.id) ? service.id : undefined,
        name: service.name,
        duration: service.duration,
        price: service.price,
      })),
    )
    return { ok: true, services: rows.map(mapService) }
  } catch (error) {
    logError('saveMyServices', error)
    return { ok: false, error: errorText(error, 'Could not publish prices') }
  }
}

/* -------------------------------------------------------------------------- */
/*  Working hours                                                             */
/* -------------------------------------------------------------------------- */

export const fetchWorkingHours = (proId: string) =>
  safe('fetchWorkingHours', [] as WorkingHours[], () =>
    http<WorkingHours[]>('GET', `/pros/${proId}/hours`),
  )

export async function saveMyHours(
  hours: WorkingHours[],
): Promise<{ hours: WorkingHours[] | null; error: string | null }> {
  try {
    return { hours: await http<WorkingHours[]>('PUT', '/pros/me/hours', hours), error: null }
  } catch (error) {
    logError('saveMyHours', error)
    return { hours: null, error: errorText(error, 'Could not save working hours') }
  }
}

/* -------------------------------------------------------------------------- */
/*  Appointments                                                              */
/* -------------------------------------------------------------------------- */

export function mapAppointment(row: any): Appt {
  return {
    id: row.id,
    pro_id: row.pro_id,
    client_id: row.client_id || undefined,
    client: row.client_name || 'Client',
    service: row.service_name || 'Service',
    service_id: row.service_id || undefined,
    day: row.day,
    time: row.time,
    price: number(row.price),
    status: row.status as ApptStatus,
    kind: row.is_block ? 'block' : undefined,
    note: row.notes || undefined,
  }
}

/** `pro` = the signed-in pro's agenda; `client` = bookings the user made. */
export const fetchAppointments = (scope: 'pro' | 'client') =>
  safe('fetchAppointments', [] as Appt[], async () =>
    (await http<any[]>('GET', `/appointments?scope=${scope}`)).map(mapAppointment),
  )

export const fetchBusySlots = (proId: string) =>
  safe('fetchBusySlots', [] as BusySlot[], () =>
    http<BusySlot[]>('GET', `/pros/${proId}/busy`),
  )

export async function createAppointment(appt: {
  /** Set when a client books another pro; omitted for the pro's own agenda. */
  pro_id?: string
  as?: 'client'
  client?: string
  service: string
  service_id?: string | null
  day: string
  time: string
  price?: number
  status?: ApptStatus
  is_block?: boolean
  notes?: string
}): Promise<{ appt: Appt | null; error: string | null }> {
  try {
    const row = await http('POST', '/appointments', appt)
    return { appt: mapAppointment(row), error: null }
  } catch (error) {
    logError('createAppointment', error)
    return { appt: null, error: errorText(error, 'Could not save the booking') }
  }
}

export const updateAppointment = (
  id: string,
  patch: {
    day?: string
    time?: string
    price?: number
    status?: ApptStatus
    notes?: string
    client_name?: string
    service_name?: string
    is_block?: boolean
  },
) =>
  safe('updateAppointment', null as Appt | null, async () =>
    mapAppointment(await http('PATCH', `/appointments/${id}`, patch)),
  )

export const deleteAppointment = (id: string) =>
  safe('deleteAppointment', false, async () => {
    await http('DELETE', `/appointments/${id}`)
    return true
  })

/* -------------------------------------------------------------------------- */
/*  Portfolio                                                                 */
/* -------------------------------------------------------------------------- */

function mapPortfolio(row: any): PortfolioItem {
  const images =
    Array.isArray(row.images) && row.images.length > 0
      ? row.images
      : row.image
        ? [row.image]
        : []
  return {
    id: row.id,
    pro_id: row.pro_id,
    image: row.image || images[0] || '',
    images,
    caption: row.caption || '',
    album: row.album || 'All',
    service: row.service || '',
    price: number(row.price),
    views: number(row.views),
    saves: number(row.saves),
    bookings: number(row.bookings),
  }
}

export const fetchPortfolio = (proId: string) =>
  safe('fetchPortfolio', [] as PortfolioItem[], async () =>
    (await http<any[]>('GET', `/portfolio?pro_id=${proId}`)).map(mapPortfolio),
  )

/** Portfolio across every pro, used by the client inspiration feed. */
export const fetchAllPortfolio = () =>
  safe('fetchAllPortfolio', [] as PortfolioItem[], async () =>
    (await http<any[]>('GET', '/portfolio?limit=60')).map(mapPortfolio),
  )

const portfolioBody = (item: Partial<PortfolioItem>) => ({
  image: item.image,
  images: item.images,
  caption: item.caption,
  album: item.album,
  service: item.service,
  price: item.price,
})

export const createPortfolioItem = (item: Omit<PortfolioItem, 'id'>) =>
  safe('createPortfolioItem', null as PortfolioItem | null, async () =>
    mapPortfolio(await http('POST', '/portfolio', portfolioBody(item))),
  )

export const updatePortfolioItem = (id: string, item: Partial<PortfolioItem>) =>
  safe('updatePortfolioItem', false, async () => {
    await http('PATCH', `/portfolio/${id}`, portfolioBody(item))
    return true
  })

export const deletePortfolioItem = (id: string) =>
  safe('deletePortfolioItem', false, async () => {
    await http('DELETE', `/portfolio/${id}`)
    return true
  })

/* -------------------------------------------------------------------------- */
/*  Reviews                                                                   */
/* -------------------------------------------------------------------------- */

const mapReview = (row: any): Review => ({ ...row, rating: number(row.rating, 5) })

export const fetchReviews = (proId?: string) =>
  safe('fetchReviews', [] as Review[], async () =>
    (await http<any[]>('GET', proId ? `/reviews?pro_id=${proId}` : '/reviews')).map(mapReview),
  )

export async function createReview(
  proId: string,
  review: { rating: number; comment: string },
): Promise<{ review: Review | null; error: string | null }> {
  try {
    const row = await http('POST', '/reviews', { pro_id: proId, ...review })
    return { review: mapReview(row), error: null }
  } catch (error) {
    logError('createReview', error)
    return { review: null, error: errorText(error, 'Could not submit review') }
  }
}

/* -------------------------------------------------------------------------- */
/*  Clients                                                                   */
/* -------------------------------------------------------------------------- */

const mapClient = (row: any): ClientRecord => ({
  ...row,
  phone: row.phone || '',
  visits: number(row.visits),
  spent: number(row.spent),
})

export const fetchClients = () =>
  safe('fetchClients', [] as ClientRecord[], async () =>
    (await http<any[]>('GET', '/clients')).map(mapClient),
  )

export const upsertClient = (client: { name: string; phone?: string; email?: string }) =>
  safe('upsertClient', null as ClientRecord | null, async () =>
    mapClient(await http('POST', '/clients', client)),
  )

export const fetchClientNotes = () =>
  safe('fetchClientNotes', [] as ClientNote[], () => http<ClientNote[]>('GET', '/notes'))

export const saveClientNote = (clientName: string, note: string) =>
  safe('saveClientNote', null as ClientNote | null, () =>
    http<ClientNote>('PUT', '/notes', { client_name: clientName, note }),
  )

/* -------------------------------------------------------------------------- */
/*  Finances                                                                  */
/* -------------------------------------------------------------------------- */

const withAmount = <T extends { amount: number }>(row: any): T => ({
  ...row,
  amount: number(row.amount),
})

export const fetchExpenses = () =>
  safe('fetchExpenses', [] as Expense[], async () =>
    (await http<any[]>('GET', '/expenses')).map((row) => withAmount<Expense>(row)),
  )

export const addExpense = (label: string, amount: number) =>
  safe('addExpense', null as Expense | null, async () =>
    withAmount<Expense>(await http('POST', '/expenses', { label, amount })),
  )

export const deleteExpense = (id: string) =>
  safe('deleteExpense', false, async () => {
    await http('DELETE', `/expenses/${id}`)
    return true
  })

export const fetchPayouts = () =>
  safe('fetchPayouts', [] as Payout[], async () =>
    (await http<any[]>('GET', '/payouts')).map((row) => withAmount<Payout>(row)),
  )

export const createPayout = (date: string, amount: number) =>
  safe('createPayout', null as Payout | null, async () =>
    withAmount<Payout>(await http('POST', '/payouts', { date, amount })),
  )

/* -------------------------------------------------------------------------- */
/*  Favorites                                                                 */
/* -------------------------------------------------------------------------- */

export const fetchFavorites = () =>
  safe('fetchFavorites', [] as string[], () => http<string[]>('GET', '/favorites'))

export const setFavorite = (proId: string, on: boolean) =>
  safe('setFavorite', false, async () => {
    await http(on ? 'PUT' : 'DELETE', `/favorites/${proId}`)
    return true
  })

/* -------------------------------------------------------------------------- */
/*  Messages                                                                  */
/* -------------------------------------------------------------------------- */

/** Clients pass `proId`; pros pass `clientName` (their own business is implied). */
export type ThreadRef = { proId?: string; clientName?: string }

const threadQuery = ({ proId, clientName }: ThreadRef) => {
  const params = new URLSearchParams()
  if (proId) params.set('pro_id', proId)
  if (clientName) params.set('client_name', clientName)
  return params.toString()
}

export const fetchMessages = (ref: ThreadRef) =>
  safe('fetchMessages', [] as Message[], () =>
    http<Message[]>('GET', `/messages?${threadQuery(ref)}`),
  )

export async function sendMessage(
  ref: ThreadRef,
  text: string,
): Promise<{ message: Message | null; error: string | null }> {
  try {
    const message = await http<Message>('POST', '/messages', {
      pro_id: ref.proId,
      client_name: ref.clientName,
      text,
    })
    return { message, error: null }
  } catch (error) {
    logError('sendMessage', error)
    return { message: null, error: errorText(error, 'Could not send the message') }
  }
}

/** Latest message of each conversation (pro inbox or client inbox). */
export const fetchThreads = (scope: 'pro' | 'client') =>
  safe('fetchThreads', [] as Message[], () =>
    http<Message[]>('GET', `/messages/threads?scope=${scope}`),
  )
