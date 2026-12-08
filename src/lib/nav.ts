import type { Screen } from './types'

/** `pro` and `booking` are per-professional; the store swaps in the right slug. */
export const ROUTES: Record<Screen, string> = {
  home: '/home',
  search: '/search',
  inspiration: '/inspiration',
  pro: '/search',
  booking: '/search',
  success: '/book/success',
  appointments: '/appointments',
  account: '/account',
  proOnboarding: '/pro/setup',
  dashboard: '/pro',
  agenda: '/pro/agenda',
  availability: '/pro/availability',
  portfolio: '/pro/portfolio',
  proProfile: '/pro/profile',
  clients: '/pro/clients',
  finances: '/pro/finances',
}

export const TITLES: Record<Screen, string> = {
  home: 'Ravoo — Book beauty & grooming',
  search: 'Search — Ravoo',
  inspiration: 'Inspiration — Ravoo',
  pro: 'Professional — Ravoo',
  booking: 'Book — Ravoo',
  success: 'Booking confirmed — Ravoo',
  appointments: 'My bookings — Ravoo',
  account: 'Account — Ravoo',
  proOnboarding: 'Set up your business — Ravoo',
  dashboard: 'Dashboard — Ravoo',
  agenda: 'Agenda — Ravoo',
  availability: 'Availability — Ravoo',
  portfolio: 'Portfolio — Ravoo',
  proProfile: 'Profile — Ravoo',
  clients: 'Clients — Ravoo',
  finances: 'Finances — Ravoo',
}

export const TAB_SCREENS: Screen[] = [
  'home',
  'search',
  'inspiration',
  'appointments',
  'account',
]

export const PRO_TAB_SCREENS: Screen[] = [
  'dashboard',
  'agenda',
  'availability',
  'portfolio',
  'proProfile',
]
