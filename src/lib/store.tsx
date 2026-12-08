import { useRouter } from 'expo-router'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import {
  addExpense as createExpenseRow,
  createAppointment,
  createMyPro,
  createPayout,
  createPortfolioItem,
  createReview,
  deleteExpense,
  deletePortfolioItem,
  fetchAppointments,
  fetchClientNotes,
  fetchClients,
  fetchExpenses,
  fetchFavorites,
  fetchPayouts,
  fetchPortfolio,
  fetchPros,
  fetchReviews,
  fetchServices,
  fetchWorkingHours,
  isUuid,
  saveClientNote,
  saveMyHours,
  saveMyServices,
  setFavorite,
  updateAppointment,
  updateMyPro,
  updatePortfolioItem,
  type NewProInput,
} from './api'
import { getCurrentUser, signOutUser, updateAccount } from './auth'
import { todayLabel } from './dates'
import { ROUTES, PRO_TAB_SCREENS, TAB_SCREENS } from './nav'
import { KEYS, read, readFlag, write, writeFlag } from './storage'
import type {
  Appt,
  AuthUser,
  ClientData,
  ClientNote,
  ClientRecord,
  Expense,
  Identity,
  Payout,
  PortfolioItem,
  Pro,
  Review,
  Role,
  Screen,
  Service,
  WorkingHours,
} from './types'

/** How often bookings are refreshed while the app is open. */
const REFRESH_MS = 20_000

const emptyClientData: ClientData = {
  name: '',
  phone: '',
  email: '',
  addresses: [],
  payments: [],
  garage: [],
  notifications: { reminders: true, newWork: true, promotions: false },
  language: 'EN',
}

const emptyIdentity: Identity = {
  name: '',
  shop: '',
  phone: '',
  location: '',
  bio: '',
  avatar: '',
}

const identityFromPro = (pro: Pro): Identity => ({
  name: pro.owner_name || pro.business_name || '',
  shop: pro.business_name || '',
  phone: pro.phone || '',
  location: pro.address || pro.city || '',
  bio: pro.bio || '',
  avatar: pro.avatar_url || '',
})

type BookingInput = {
  service: string
  price: number
  time: string
  addons: { label: string; price: number }[]
  day?: string
  note?: string
  proId?: string
  serviceId?: string
}

type Store = {
  hydrated: boolean
  /** True once the saved session (if any) has been checked with the server. */
  ready: boolean
  role: Role
  onboarded: boolean
  authenticated: boolean
  currentUser: AuthUser | null
  hasPro: boolean
  /** Services of the signed-in pro. */
  services: Service[]
  /** Pro agenda in pro mode, the user's own bookings in client mode. */
  appts: Appt[]
  pros: Pro[]
  /** The signed-in user's own business, when one exists. */
  pro: Pro | null
  reviews: Review[]
  paused: boolean
  portfolio: PortfolioItem[]
  workingHours: WorkingHours[]
  clients: ClientRecord[]
  clientData: ClientData
  identity: Identity
  expenses: Expense[]
  payouts: Payout[]
  clientNotes: Record<string, string>
  favorites: Set<string>
  lastBooking: Appt | null
  loginOpen: boolean
  pendingRoute: Screen | null
  toast: string | null
  go: (screen: Screen) => void
  requestAuth: (screen: Screen) => void
  completeOnboarding: (role: Role) => void
  createPro: (input: NewProInput) => Promise<boolean>
  selectRole: (role: Role) => void
  switchRole: (role: Role) => void
  openLogin: (pending?: Screen | null) => void
  closeLogin: () => void
  completeLogin: (user?: AuthUser | null) => void
  logout: () => Promise<void>
  refresh: () => Promise<void>
  book: (input: BookingInput) => Promise<Appt>
  upsertAppt: (appt: Appt) => void
  publishServices: (next: Service[]) => Promise<void>
  setPaused: (value: boolean) => void
  savePortfolio: (items: PortfolioItem[]) => void
  saveHours: (hours: WorkingHours[]) => Promise<boolean>
  saveClientData: (next: ClientData) => void
  saveIdentity: (next: Identity) => void
  saveNotes: (next: Record<string, string>) => void
  addExpense: (expense: Expense) => void
  removeExpense: (index: number) => void
  addPayout: (payout: Payout) => void
  addReview: (
    proId: string,
    review: { client_name?: string; rating: number; comment: string },
  ) => Promise<Review | null>
  toggleFavorite: (proId: string, label?: string) => void
  showToast: (message: string) => void
}

const StoreContext = createContext<Store | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [hydrated, setHydrated] = useState(false)
  const [ready, setReady] = useState(false)
  const [role, setRoleState] = useState<Role>('client')
  const [onboarded, setOnboarded] = useState(false)
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null)
  const [myPro, setMyPro] = useState<Pro | null>(null)
  const [services, setServices] = useState<Service[]>([])
  const [proAppts, setProAppts] = useState<Appt[]>([])
  const [clientAppts, setClientAppts] = useState<Appt[]>([])
  const [pros, setPros] = useState<Pro[]>([])
  const [reviews, setReviews] = useState<Review[]>([])
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([])
  const [workingHours, setWorkingHours] = useState<WorkingHours[]>([])
  const [clients, setClients] = useState<ClientRecord[]>([])
  const [clientData, setClientData] = useState<ClientData>(emptyClientData)
  const [identity, setIdentity] = useState<Identity>(emptyIdentity)
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [payouts, setPayouts] = useState<Payout[]>([])
  const [clientNotes, setClientNotes] = useState<Record<string, string>>({})
  const [favorites, setFavorites] = useState<Set<string>>(new Set())
  const [lastBooking, setLastBooking] = useState<Appt | null>(null)
  const [loginOpen, setLoginOpen] = useState(false)
  const [pendingRoute, setPendingRoute] = useState<Screen | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const portfolioRef = useRef(portfolio)
  const notesRef = useRef(clientNotes)

  useEffect(() => {
    portfolioRef.current = portfolio
    notesRef.current = clientNotes
  }, [portfolio, clientNotes])

  const showToast = useCallback((message: string) => {
    setToast(message)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 2800)
  }, [])

  /** Loads the pro workspace for the signed-in pro. */
  const loadProWorkspace = useCallback(async (pro: Pro) => {
    const [svc, appts, folio, hours, crm, notes, exp, pay, revs] = await Promise.all([
      fetchServices(pro.id),
      fetchAppointments('pro'),
      fetchPortfolio(pro.id),
      fetchWorkingHours(pro.id),
      fetchClients(),
      fetchClientNotes(),
      fetchExpenses(),
      fetchPayouts(),
      fetchReviews(pro.id),
    ])
    setMyPro(pro)
    setIdentity(identityFromPro(pro))
    setServices(svc)
    setProAppts(appts)
    setPortfolio(folio)
    portfolioRef.current = folio
    setWorkingHours(hours)
    setClients(crm)
    const noteMap = Object.fromEntries(
      notes.map((note: ClientNote) => [note.client_name, note.note]),
    )
    setClientNotes(noteMap)
    notesRef.current = noteMap
    setExpenses(exp)
    setPayouts(pay)
    setReviews(revs)
  }, [])

  const clearAccount = useCallback(() => {
    setCurrentUser(null)
    setMyPro(null)
    setIdentity(emptyIdentity)
    setServices([])
    setProAppts([])
    setClientAppts([])
    setPortfolio([])
    portfolioRef.current = []
    setWorkingHours([])
    setClients([])
    setClientNotes({})
    notesRef.current = {}
    setExpenses([])
    setPayouts([])
    setReviews([])
    setFavorites(new Set())
    setLastBooking(null)
  }, [])

  /** Loads everything that belongs to the signed-in account. */
  const loadAccount = useCallback(
    async (user: AuthUser, pro: Pro | null) => {
      setCurrentUser(user)
      setClientData((prev) => ({
        ...prev,
        ...(user.preferences ?? {}),
        name: user.fullName || prev.name,
        email: user.email || prev.email,
        phone: user.phone || prev.phone,
      }))
      const [mine, favs] = await Promise.all([
        fetchAppointments('client'),
        fetchFavorites(),
      ])
      setClientAppts(mine)
      setFavorites(new Set(favs))
      if (pro) await loadProWorkspace(pro)
      else setMyPro(null)
    },
    [loadProWorkspace],
  )

  /** Device preferences first, then the session and public catalogue. */
  useEffect(() => {
    let active = true

    ;(async () => {
      const [onboardedFlag, storedRole, storedClient] = await Promise.all([
        readFlag(KEYS.onboarded),
        read<Role>(KEYS.role, 'client'),
        read<ClientData>(KEYS.clientProfile, emptyClientData),
      ])
      if (!active) return

      setOnboarded(onboardedFlag)
      setRoleState(storedRole)
      setClientData(storedClient)
      setHydrated(true)

      const [session, catalogue] = await Promise.all([
        getCurrentUser().catch(() => null),
        fetchPros(),
      ])
      if (!active) return
      setPros(catalogue)
      if (session) {
        await loadAccount(session.user, session.pro)
        if (!session.pro && storedRole === 'pro') setRoleState('client')
      } else if (storedRole === 'pro') {
        setRoleState('client')
      }
      setReady(true)
    })()

    return () => {
      active = false
    }
  }, [loadAccount])

  /** Client-only preferences stay mirrored on this device. */
  useEffect(() => {
    if (hydrated) write(KEYS.clientProfile, clientData)
  }, [clientData, hydrated])

  /** Keep bookings fresh so pros see new requests and clients see answers. */
  useEffect(() => {
    if (!currentUser) return
    const timer = setInterval(() => {
      void fetchAppointments('client').then(setClientAppts)
      if (myPro) void fetchAppointments('pro').then(setProAppts)
    }, REFRESH_MS)
    return () => clearInterval(timer)
  }, [currentUser, myPro])

  const refresh = useCallback(async () => {
    const [catalogue, session] = await Promise.all([
      fetchPros(),
      getCurrentUser().catch(() => null),
    ])
    setPros(catalogue)
    if (session) await loadAccount(session.user, session.pro)
  }, [loadAccount])

  const go = useCallback(
    (screen: Screen) => {
      const path =
        screen === 'pro' && myPro
          ? `/pro/${myPro.slug}`
          : screen === 'booking' && myPro
            ? `/book/${myPro.slug}`
            : ROUTES[screen]
      if (TAB_SCREENS.includes(screen) || PRO_TAB_SCREENS.includes(screen)) {
        router.replace(path as never)
      } else {
        router.push(path as never)
      }
    },
    [myPro, router],
  )

  const openLogin = useCallback((pending: Screen | null = null) => {
    setPendingRoute(pending)
    setLoginOpen(true)
  }, [])

  const closeLogin = useCallback(() => {
    setLoginOpen(false)
    setPendingRoute(null)
  }, [])

  const completeLogin = useCallback(
    (user?: AuthUser | null) => {
      setLoginOpen(false)
      const destination = pendingRoute
      setPendingRoute(null)

      void (async () => {
        const session = await getCurrentUser().catch(() => null)
        const signedIn = session?.user ?? user
        if (!signedIn) return
        await loadAccount(signedIn, session?.pro ?? null)
        // Pros land on their workspace; everyone else on what they asked for.
        if (session?.pro && signedIn.role === 'pro' && !destination) {
          write(KEYS.role, 'pro')
          setRoleState('pro')
          router.replace('/pro' as never)
        } else if (destination) {
          go(destination)
        }
      })()
    },
    [go, loadAccount, pendingRoute, router],
  )

  const authenticated = currentUser !== null

  const requestAuth = useCallback(
    (screen: Screen) => {
      if (authenticated) go(screen)
      else openLogin(screen)
    },
    [authenticated, go, openLogin],
  )

  const completeOnboarding = useCallback(
    (nextRole: Role) => {
      writeFlag(KEYS.onboarded, true)
      setOnboarded(true)
      if (nextRole === 'pro' && !myPro) {
        // Pros need an account and a business profile before the workspace.
        write(KEYS.role, 'client')
        setRoleState('client')
        router.replace('/home' as never)
        if (authenticated) router.push('/pro/setup' as never)
        else openLogin('proOnboarding')
        return
      }
      write(KEYS.role, nextRole)
      setRoleState(nextRole)
      router.replace((nextRole === 'client' ? '/home' : '/pro') as never)
    },
    [authenticated, myPro, openLogin, router],
  )

  const selectRole = useCallback((nextRole: Role) => {
    write(KEYS.role, nextRole)
    setRoleState(nextRole)
  }, [])

  const switchRole = useCallback(
    (nextRole: Role) => {
      if (nextRole === 'pro' && !myPro) {
        requestAuth('proOnboarding')
        return
      }
      write(KEYS.role, nextRole)
      setRoleState(nextRole)
      void fetchPros().then((fresh) => {
        if (fresh.length > 0) setPros(fresh)
      })
      router.replace((nextRole === 'client' ? '/home' : '/pro') as never)
    },
    [myPro, requestAuth, router],
  )

  const createPro = useCallback(
    async (input: NewProInput) => {
      const { pro, error } = await createMyPro(input)
      if (!pro) {
        showToast(error || 'Could not create your profile')
        return false
      }
      await loadProWorkspace(pro)
      setPros(await fetchPros())
      setCurrentUser((prev) => (prev ? { ...prev, role: 'pro', proId: pro.id } : prev))
      write(KEYS.role, 'pro')
      setRoleState('pro')
      showToast('Your pro profile is live 🎉')
      router.replace('/pro' as never)
      return true
    },
    [loadProWorkspace, router, showToast],
  )

  const logout = useCallback(async () => {
    await signOutUser()
    writeFlag(KEYS.onboarded, false)
    write(KEYS.role, 'client')
    clearAccount()
    setClientData(emptyClientData)
    setOnboarded(false)
    setRoleState('client')
    router.replace('/' as never)
  }, [clearAccount, router])

  /** Pro agenda edits, or a client cancelling their own booking. */
  const upsertAppt = useCallback(
    (appt: Appt) => {
      const isProEdit = role === 'pro' && myPro !== null
      const setList = isProEdit ? setProAppts : setClientAppts
      setList((prev) =>
        prev.some((item) => String(item.id) === String(appt.id))
          ? prev.map((item) => (String(item.id) === String(appt.id) ? appt : item))
          : [appt, ...prev],
      )

      void (async () => {
        if (isUuid(appt.id)) {
          const saved = await updateAppointment(
            appt.id,
            isProEdit
              ? {
                  client_name: appt.kind === 'block' ? 'Blocked' : appt.client,
                  service_name: appt.service,
                  day: appt.day,
                  time: appt.time,
                  price: appt.price,
                  status: appt.status,
                  notes: appt.note || '',
                  is_block: appt.kind === 'block',
                }
              : { status: appt.status },
          )
          if (saved) {
            setList((prev) => prev.map((item) => (item.id === saved.id ? saved : item)))
            if (isProEdit && appt.status === 'Done') void fetchClients().then(setClients)
          } else {
            showToast('Could not update the appointment')
            void fetchAppointments(isProEdit ? 'pro' : 'client').then(setList)
          }
          return
        }

        if (!isProEdit) return
        const { appt: created, error } = await createAppointment({
          client: appt.kind === 'block' ? 'Blocked' : appt.client,
          service: appt.service,
          service_id: services.find((item) => item.name === appt.service)?.id,
          day: appt.day,
          time: appt.time,
          price: appt.price,
          status: appt.status,
          is_block: appt.kind === 'block',
          notes: appt.note,
        })

        if (created) {
          setProAppts((prev) =>
            prev.map((item) => (String(item.id) === String(appt.id) ? created : item)),
          )
          if (appt.kind !== 'block') void fetchClients().then(setClients)
        } else {
          setProAppts((prev) => prev.filter((item) => String(item.id) !== String(appt.id)))
          showToast(error || 'Could not save the appointment')
        }
      })()
    },
    [myPro, role, services, showToast],
  )

  const book = useCallback(
    async (input: BookingInput) => {
      if (!input.proId) {
        showToast('Choose a professional first')
        throw new Error('booking-failed')
      }
      const { appt: created, error } = await createAppointment({
        pro_id: input.proId,
        as: 'client',
        service: input.service,
        service_id: input.serviceId,
        day: input.day || todayLabel,
        time: input.time,
        notes: input.note,
      })

      if (!created) {
        showToast(error || 'Could not save the booking. Check your connection.')
        throw new Error('booking-failed')
      }

      setClientAppts((prev) => [created, ...prev])
      if (myPro && created.pro_id === myPro.id) setProAppts((prev) => [created, ...prev])
      setLastBooking(created)
      return created
    },
    [myPro, showToast],
  )

  const publishServices = useCallback(
    async (next: Service[]) => {
      setServices(next)
      const result = await saveMyServices(next)
      if (result.ok && result.services) {
        setServices(result.services)
        showToast('Prices published')
      } else {
        showToast(result.error || 'Could not publish prices')
        if (myPro) setServices(await fetchServices(myPro.id))
      }
    },
    [myPro, showToast],
  )

  const setPaused = useCallback(
    (value: boolean) => {
      if (!myPro) return
      setMyPro({ ...myPro, is_paused: value })
      setPros((prev) =>
        prev.map((item) => (item.id === myPro.id ? { ...item, is_paused: value } : item)),
      )
      void updateMyPro({ is_paused: value }).then((saved) => {
        if (!saved) {
          setMyPro((prev) => (prev ? { ...prev, is_paused: !value } : prev))
          showToast('Could not update your booking status')
        }
      })
    },
    [myPro, showToast],
  )

  const savePortfolio = useCallback(
    (items: PortfolioItem[]) => {
      const previous = portfolioRef.current
      portfolioRef.current = items
      setPortfolio(items)

      void (async () => {
        const nextIds = new Set(items.map((item) => String(item.id)))
        const removed = previous.filter(
          (item) => isUuid(item.id) && !nextIds.has(String(item.id)),
        )
        const before = new Map(previous.map((item) => [String(item.id), item]))
        const results = await Promise.all([
          ...removed.map((item) => deletePortfolioItem(String(item.id))),
          ...items.map((item) => {
            if (!isUuid(item.id)) return createPortfolioItem(item).then(Boolean)
            // Only send items that actually changed.
            return before.get(String(item.id)) === item
              ? Promise.resolve(true)
              : updatePortfolioItem(item.id, item)
          }),
        ])
        if (results.some((ok) => !ok)) showToast('Some portfolio changes were not saved')
        if (myPro) {
          const fresh = await fetchPortfolio(myPro.id)
          portfolioRef.current = fresh
          setPortfolio(fresh)
        }
      })()
    },
    [myPro, showToast],
  )

  const saveHours = useCallback(
    async (hours: WorkingHours[]) => {
      setWorkingHours(hours)
      const { hours: saved, error } = await saveMyHours(hours)
      if (saved) {
        setWorkingHours(saved)
        return true
      }
      showToast(error || 'Could not save working hours')
      if (myPro) setWorkingHours(await fetchWorkingHours(myPro.id))
      return false
    },
    [myPro, showToast],
  )

  const saveClientData = useCallback(
    (next: ClientData) => {
      setClientData(next)
      if (!currentUser) return
      const nameChanged = next.name && next.name !== currentUser.fullName
      const phoneChanged = next.phone !== (currentUser.phone || '')
      void updateAccount({
        ...(nameChanged ? { full_name: next.name } : {}),
        ...(phoneChanged ? { phone: next.phone } : {}),
        preferences: {
          addresses: next.addresses,
          payments: next.payments,
          garage: next.garage,
          notifications: next.notifications,
          language: next.language,
        },
      }).then((user) => {
        if (user) setCurrentUser(user)
        else showToast('Could not save your profile')
      })
    },
    [currentUser, showToast],
  )

  const saveIdentity = useCallback(
    (next: Identity) => {
      setIdentity(next)
      if (!myPro) return
      const patch: Partial<Pro> = {
        owner_name: next.name,
        business_name: next.shop || myPro.business_name,
        phone: next.phone,
        address: next.location || myPro.address,
        bio: next.bio,
        ...(next.avatar ? { avatar_url: next.avatar } : {}),
      }
      setMyPro({ ...myPro, ...patch })
      setPros((prev) => prev.map((item) => (item.id === myPro.id ? { ...item, ...patch } : item)))

      void updateMyPro(patch).then((saved) => {
        if (!saved) {
          showToast('Could not save your profile')
          return
        }
        setMyPro(saved)
        setPros((prev) => prev.map((item) => (item.id === saved.id ? saved : item)))
      })
    },
    [myPro, showToast],
  )

  const saveNotes = useCallback(
    (next: Record<string, string>) => {
      const previous = notesRef.current
      notesRef.current = next
      setClientNotes(next)

      const changed = Object.keys(next).filter((name) => next[name] !== previous[name])
      void (async () => {
        for (const name of changed) {
          const row = await saveClientNote(name, next[name])
          if (!row) showToast(`Could not save notes for ${name}`)
        }
      })()
    },
    [showToast],
  )

  const addExpense = useCallback(
    (expense: Expense) => {
      const optimistic: Expense = { ...expense }
      setExpenses((prev) => [optimistic, ...prev])
      void (async () => {
        const row = await createExpenseRow(expense.label, expense.amount)
        if (row) {
          setExpenses((prev) => prev.map((item) => (item === optimistic ? row : item)))
        } else {
          setExpenses((prev) => prev.filter((item) => item !== optimistic))
          showToast('Could not add the expense')
        }
      })()
    },
    [showToast],
  )

  const removeExpense = useCallback(
    (index: number) => {
      const target = expenses[index]
      if (!target) return
      setExpenses((prev) => prev.filter((_, position) => position !== index))
      if (isUuid(target.id)) {
        void deleteExpense(target.id).then((ok) => {
          if (!ok) {
            showToast('Could not remove the expense')
            void fetchExpenses().then(setExpenses)
          }
        })
      }
    },
    [expenses, showToast],
  )

  const addPayout = useCallback(
    (payout: Payout) => {
      const optimistic: Payout = { ...payout }
      setPayouts((prev) => [optimistic, ...prev])
      void (async () => {
        const row = await createPayout(payout.date, payout.amount)
        if (row) {
          setPayouts((prev) => prev.map((item) => (item === optimistic ? row : item)))
        } else {
          setPayouts((prev) => prev.filter((item) => item !== optimistic))
          showToast('Could not request the payout')
        }
      })()
    },
    [showToast],
  )

  const addReview = useCallback(
    async (proId: string, review: { rating: number; comment: string }) => {
      const { review: created, error } = await createReview(proId, {
        rating: review.rating,
        comment: review.comment,
      })
      if (created) {
        if (myPro?.id === proId) setReviews((prev) => [created, ...prev])
        // Ratings are recomputed on the server.
        void fetchPros().then((fresh) => fresh.length && setPros(fresh))
        showToast('Review submitted! Thank you.')
        return created
      }
      showToast(error || 'Could not submit review')
      return null
    },
    [myPro, showToast],
  )

  const toggleFavorite = useCallback(
    (proId: string, label?: string) => {
      if (!currentUser) {
        openLogin(null)
        showToast('Sign in to save favorites')
        return
      }
      const on = !favorites.has(proId)
      setFavorites((prev) => {
        const next = new Set(prev)
        if (on) next.add(proId)
        else next.delete(proId)
        return next
      })
      showToast(on ? `Added ${label || 'pro'} to favorites` : 'Removed from favorites')
      void setFavorite(proId, on).then((ok) => {
        if (ok) return
        showToast('Could not update favorites')
        setFavorites((prev) => {
          const next = new Set(prev)
          if (on) next.delete(proId)
          else next.add(proId)
          return next
        })
      })
    },
    [currentUser, favorites, openLogin, showToast],
  )

  const value = useMemo<Store>(
    () => ({
      hydrated,
      ready,
      role,
      onboarded,
      authenticated,
      currentUser,
      hasPro: myPro !== null,
      services,
      appts: role === 'pro' && myPro ? proAppts : clientAppts,
      pros,
      pro: myPro,
      reviews,
      paused: Boolean(myPro?.is_paused),
      portfolio,
      workingHours,
      clients,
      clientData,
      identity,
      expenses,
      payouts,
      clientNotes,
      favorites,
      lastBooking,
      loginOpen,
      pendingRoute,
      toast,
      go,
      requestAuth,
      completeOnboarding,
      createPro,
      selectRole,
      switchRole,
      openLogin,
      closeLogin,
      completeLogin,
      logout,
      refresh,
      book,
      upsertAppt,
      publishServices,
      setPaused,
      savePortfolio,
      saveHours,
      saveClientData,
      saveIdentity,
      saveNotes,
      addExpense,
      removeExpense,
      addPayout,
      addReview,
      toggleFavorite,
      showToast,
    }),
    [
      hydrated,
      ready,
      role,
      onboarded,
      authenticated,
      currentUser,
      myPro,
      services,
      proAppts,
      clientAppts,
      pros,
      reviews,
      portfolio,
      workingHours,
      clients,
      clientData,
      identity,
      expenses,
      payouts,
      clientNotes,
      favorites,
      lastBooking,
      loginOpen,
      pendingRoute,
      toast,
      go,
      requestAuth,
      completeOnboarding,
      createPro,
      selectRole,
      switchRole,
      openLogin,
      closeLogin,
      completeLogin,
      logout,
      refresh,
      book,
      upsertAppt,
      publishServices,
      setPaused,
      savePortfolio,
      saveHours,
      saveClientData,
      saveIdentity,
      saveNotes,
      addExpense,
      removeExpense,
      addPayout,
      addReview,
      toggleFavorite,
      showToast,
    ],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const store = useContext(StoreContext)
  if (!store) throw new Error('useStore must be used inside AppProvider')
  return store
}

export const useHasPro = () => useStore().hasPro
