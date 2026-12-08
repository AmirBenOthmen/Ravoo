export type Role = 'client' | 'pro'

export type Screen =
  | 'home'
  | 'search'
  | 'inspiration'
  | 'pro'
  | 'booking'
  | 'success'
  | 'appointments'
  | 'account'
  | 'proOnboarding'
  | 'dashboard'
  | 'agenda'
  | 'availability'
  | 'portfolio'
  | 'proProfile'
  | 'clients'
  | 'finances'

export type Service = {
  id?: string
  pro_id?: string
  name: string
  duration: string
  duration_minutes?: number
  price: number
  is_active?: boolean
}

export type ApptStatus =
  | 'Pending'
  | 'Confirmed'
  | 'In progress'
  | 'Done'
  | 'No-show'
  | 'Cancelled'

export type Appt = {
  id: number | string
  pro_id?: string
  client_id?: string
  client: string
  service: string
  service_id?: string
  day: string
  time: string
  price: number
  status: ApptStatus
  kind?: 'block'
  note?: string
}

export type Pro = {
  id: string
  user_id?: string | null
  slug: string
  business_name: string
  owner_name?: string | null
  phone?: string | null
  profession: string
  bio?: string | null
  address: string
  city: string
  latitude?: number | null
  longitude?: number | null
  rating: number
  review_count: number
  avatar_url?: string | null
  cover_url?: string | null
  is_paused?: boolean
  buffer_minutes?: number
}

export type WorkingHours = {
  id?: string
  pro_id?: string
  day_of_week: number
  day_name: string
  start_time: string
  end_time: string
  is_enabled: boolean
}

export type PortfolioItem = {
  id: number | string
  pro_id?: string
  image: string
  images: string[]
  caption: string
  album: string
  service: string
  price: number
  views: number
  saves: number
  bookings: number
}

export type Review = {
  id: string
  pro_id: string
  client_name: string
  rating: number
  comment: string
  created_at?: string
}

export type ClientRecord = {
  id: string
  pro_id: string
  name: string
  phone: string
  email?: string | null
  visits: number
  spent: number
  last_visit?: string | null
}

export type ClientNote = {
  id?: string
  pro_id?: string
  client_name: string
  note: string
  updated_at?: string
}

export type Address = {
  label: string
  address: string
  note: string
}

export type Payment = {
  brand: string
  last4: string
  expiry: string
}

export type Vehicle = {
  brand: string
  model: string
  plate: string
  year: string
}

export type ClientData = {
  name: string
  phone: string
  email: string
  addresses: Address[]
  payments: Payment[]
  garage: Vehicle[]
  notifications: {
    reminders: boolean
    newWork: boolean
    promotions: boolean
  }
  language: string
}

export type Identity = {
  name: string
  shop: string
  phone: string
  location: string
  bio: string
  avatar?: string
}

export type Expense = {
  id?: string
  pro_id?: string
  label: string
  amount: number
  created_at?: string
}

export type Payout = {
  id?: string
  pro_id?: string
  date: string
  amount: number
  status?: 'Processing' | 'Paid'
  created_at?: string
}

export type AuthUser = {
  id: string
  email: string
  fullName: string
  phone?: string
  role: Role
  proId?: string | null
  /** Client extras saved with the account (addresses, cars, settings). */
  preferences?: Pick<
    ClientData,
    'addresses' | 'payments' | 'garage' | 'notifications' | 'language'
  > | null
}

export type Message = {
  id: string
  pro_id: string
  client_name: string
  sender: 'client' | 'pro'
  text: string
  created_at: string
}

/** A slot already taken on a pro's agenda (no client details). */
export type BusySlot = {
  day: string
  time: string
  service: string
  duration_minutes: number
  status: ApptStatus
}
