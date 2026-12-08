import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'

import { Screen } from '../../components/layout'
import { MessageSheet } from '../../components/sheets'
import { Button, Field, Icon, Progress } from '../../components/ui'
import {
  fetchBusySlots,
  fetchProProfile,
  fetchServices,
  fetchWorkingHours,
} from '../../lib/api'
import { photos } from '../../lib/demo'
import {
  dayNumber,
  dayShort,
  longDay,
  toMinutes,
  todayIndex,
  weekDates,
  weekDays,
} from '../../lib/dates'
import { useStore } from '../../lib/store'
import { colors, fonts, shadow, softShadow } from '../../lib/theme'
import type { BusySlot, Pro, Service, WorkingHours } from '../../lib/types'

export default function BookingScreen() {
  const { slug, service: queryService } = useLocalSearchParams<{ slug?: string; service?: string }>()
  const { book, showToast, clientData, currentUser, authenticated, openLogin, pro: myPro } =
    useStore()
  const router = useRouter()
  const [pro, setPro] = useState<Pro | null>(null)
  const [services, setServices] = useState<Service[]>([])
  const [hours, setHours] = useState<WorkingHours[]>([])
  const [booked, setBooked] = useState<BusySlot[]>([])
  const [step, setStep] = useState(1)
  const [serviceName, setServiceName] = useState(
    queryService ? decodeURIComponent(queryService) : '',
  )
  const [day, setDay] = useState(weekDays[todayIndex] ?? weekDays[0])
  const [pickedTime, setPickedTime] = useState('')
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(false)
  const [askOpen, setAskOpen] = useState(false)

  useEffect(() => {
    let active = true

    ;(async () => {
      const found = slug ? await fetchProProfile(slug) : null
      if (!active) return
      setPro(found)
      if (!found) return
      const [list, schedule, busy] = await Promise.all([
        fetchServices(found.id),
        fetchWorkingHours(found.id),
        fetchBusySlots(found.id),
      ])
      if (!active) return
      setServices(list)
      setHours(schedule)
      setBooked(busy)
    })()

    return () => {
      active = false
    }
  }, [slug])

  const activeName = services.some((service) => service.name === serviceName)
    ? serviceName
    : services[0]?.name ?? ''

  const selected =
    services.find((service) => service.name === activeName) ?? {
      name: 'Service',
      duration: '30 min',
      duration_minutes: 30,
      price: 0,
    }

  const proName = pro?.owner_name || pro?.business_name || 'your pro'
  const proFirstName = proName.split(' ')[0]

  const dayIndex = weekDays.indexOf(day)
  const dayDate = dayIndex >= 0 ? weekDates[dayIndex] : new Date()
  // Working hours use 0 = Sunday … 6 = Saturday, like Date#getDay.
  const dayOfWeek = dayDate.getDay()
  const dayHours = hours.find((row) => row.day_of_week === dayOfWeek)
  const isToday = dayIndex === todayIndex
  const isPast = dayIndex >= 0 && dayIndex < todayIndex

  const slots = useMemo(() => {
    if (isPast || pro?.is_paused) return []
    if (!dayHours || !dayHours.is_enabled) return []
    const open = toMinutes(dayHours.start_time)
    const close = toMinutes(dayHours.end_time)
    if (open < 0 || close <= open) return []

    const duration = selected.duration_minutes || 30
    const now = new Date()
    const nowMinutes = now.getHours() * 60 + now.getMinutes()
    const next: string[] = []

    for (let start = open; start + duration <= close; start += 30) {
      if (isToday && start <= nowMinutes) continue
      const end = start + duration
      const clash = booked.some((appt) => {
        if (appt.day !== day || appt.status === 'Cancelled') return false
        const apptStart = toMinutes(appt.time)
        if (apptStart < 0) return false
        const apptEnd = apptStart + (appt.duration_minutes || 30)
        return start < apptEnd && apptStart < end
      })
      if (!clash) {
        next.push(
          `${String(Math.floor(start / 60)).padStart(2, '0')}:${String(start % 60).padStart(2, '0')}`,
        )
      }
    }
    return next
  }, [booked, day, dayHours, isPast, isToday, pro?.is_paused, selected.duration_minutes])

  const time = slots.includes(pickedTime) ? pickedTime : slots[0] ?? ''

  const total = selected.price

  const back = () => {
    if (step > 1) setStep(step - 1)
    else if (router.canGoBack()) router.back()
    else router.replace((slug ? `/pro/${slug}` : '/search') as never)
  }

  const confirm = async () => {
    if (loading || !time) return
    if (!authenticated) {
      openLogin(null)
      showToast('Sign in to confirm your booking')
      return
    }
    if (myPro && pro && myPro.id === pro.id) {
      showToast('This is your own business. Add bookings from your agenda.')
      return
    }
    setLoading(true)
    try {
      await book({
        service: selected.name,
        price: selected.price,
        addons: [],
        day,
        time,
        note: note.trim() || undefined,
        proId: pro?.id,
        serviceId: selected.id,
      })
      router.push('/book/success')
    } catch {
      // The store already explained why; refresh the taken slots.
      if (pro) setBooked(await fetchBusySlots(pro.id))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Screen
      nav={false}
      topBar={false}
      bottomInset={20}
      header={
        <>
          <View style={styles.topbar}>
            <Pressable onPress={back} style={styles.backBtn}>
              <Icon name="back" size={22} />
            </Pressable>
            <Text style={styles.topTitle}>Book with {proFirstName}</Text>
            <View style={{ width: 46 }} />
          </View>
          <Progress value={step * 33.33} />
        </>
      }
      contentStyle={{ paddingHorizontal: 18, paddingTop: 25 }}
      footer={
        <View style={styles.footer}>
          <View>
            <Text style={styles.footerLabel}>Total</Text>
            <Text style={styles.footerTotal}>
              {total} DT <Text style={styles.footerDuration}>· {selected.duration}</Text>
            </Text>
          </View>
          <Button
            label={step === 3 ? 'Confirm booking' : 'Continue'}
            icon="arrow"
            loading={loading}
            onPress={() => {
              if (step === 1 && services.length === 0) {
                showToast('No services to book yet')
                return
              }
              if (step === 2 && !time) {
                showToast('Pick a time to continue')
                return
              }
              if (step < 3) setStep(step + 1)
              else confirm()
            }}
          />
        </View>
      }
    >
      <Text style={styles.eyebrow}>STEP {step} OF 3</Text>

      {step === 1 ? (
        <>
          <Text style={styles.title}>Choose your service</Text>
          <Text style={styles.subtitle}>Prices and durations come straight from {proFirstName}.</Text>
          <View style={{ gap: 8 }}>
            {services.map((service) => {
              const chosen = activeName === service.name
              return (
                <Pressable
                  key={service.name}
                  onPress={() => setServiceName(service.name)}
                  style={[styles.service, chosen && styles.serviceChosen]}
                >
                  <View style={[styles.radio, chosen && styles.radioActive]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.serviceName}>{service.name}</Text>
                    <Text style={styles.serviceDuration}>{service.duration}</Text>
                  </View>
                  <Text style={styles.servicePrice}>{service.price} DT</Text>
                </Pressable>
              )
            })}
            {services.length === 0 ? (
              <Text style={styles.emptySlots}>
                {proFirstName} hasn&apos;t published services yet.
              </Text>
            ) : null}
          </View>
        </>
      ) : null}

      {step === 2 ? (
        <>
          <Text style={styles.title}>Pick a date & time</Text>
          <Text style={styles.subtitle}>
            {pro?.is_paused
              ? `${proFirstName} is not taking new bookings right now.`
              : isPast
              ? `${day} has already passed — pick another day.`
              : dayHours?.is_enabled
                ? `${proFirstName} is open ${dayHours.start_time.slice(0, 5)}–${dayHours.end_time.slice(0, 5)}.`
                : `${proFirstName} is not taking bookings on ${day}.`}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
            {weekDays.map((item, index) => {
              const active = item === day
              const past = index < todayIndex
              return (
                <Pressable
                  key={item}
                  disabled={past}
                  onPress={() => setDay(item)}
                  style={[styles.date, active && styles.dateActive, past && { opacity: 0.35 }]}
                >
                  <Text style={[styles.dateDay, active && { color: colors.white }]}>
                    {dayShort(item)}
                  </Text>
                  <Text style={[styles.dateNumber, active && { color: colors.white }]}>
                    {dayNumber(item)}
                  </Text>
                  {index === todayIndex ? (
                    <View style={[styles.dateDot, active && { backgroundColor: colors.white }]} />
                  ) : null}
                </Pressable>
              )
            })}
          </ScrollView>
          <View style={styles.timeHead}>
            <Text style={styles.timeTitle}>
              {slots.length ? 'Available times' : 'No open times'}
            </Text>
            <Text style={styles.timeCount}>
              {slots.length} {slots.length === 1 ? 'slot' : 'slots'}
            </Text>
          </View>
          <View style={styles.times}>
            {slots.map((item) => {
              const active = time === item
              return (
                <Pressable
                  key={item}
                  onPress={() => setPickedTime(item)}
                  style={[styles.time, active && styles.timeActive]}
                >
                  <Text style={[styles.timeText, active && { color: colors.white }]}>
                    {item}
                  </Text>
                </Pressable>
              )
            })}
          </View>
          {slots.length === 0 ? (
            <Text style={styles.emptySlots}>
              No slots left on {day}. Try another day or ask {proFirstName} for a time.
            </Text>
          ) : null}
          <View style={styles.notice}>
            <Icon name="clock" size={20} color={colors.violet} />
            <View style={{ flex: 1 }}>
              <Text style={styles.noticeTitle}>Need another time?</Text>
              <Text style={styles.noticeText}>Message {proFirstName} and ask for another slot.</Text>
            </View>
            <Pressable onPress={() => setAskOpen(true)} hitSlop={10}>
              <Icon name="chevron" size={18} color={colors.muted} />
            </Pressable>
          </View>
        </>
      ) : null}

      {step === 3 ? (
        <>
          <Text style={styles.title}>Review & confirm</Text>
          <Text style={styles.subtitle}>
            {(currentUser?.fullName || clientData.name)
              ? `You’re almost set, ${(currentUser?.fullName || clientData.name).split(' ')[0]}.`
              : 'You’re almost set.'}
          </Text>
          <View style={styles.summary}>
            <View style={styles.summaryPro}>
              <Image
                source={{ uri: pro?.avatar_url || photos.portrait }}
                style={styles.summaryAvatar}
              />
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={styles.summaryName}>{proName}</Text>
                  <View style={styles.verified}>
                    <Text style={styles.verifiedText}>✓</Text>
                  </View>
                </View>
                <Text style={styles.summaryAddress}>
                  {pro?.address || pro?.city || 'Address on file'}
                </Text>
              </View>
            </View>
            <View style={styles.summaryLine}>
              <Text style={styles.summaryLabel}>{selected.name}</Text>
              <Text style={styles.summaryValue}>{selected.price} DT</Text>
            </View>
            <View style={styles.summaryLine}>
              <Text style={styles.summaryLabel}>{longDay(day)}</Text>
              <Text style={styles.summaryValue}>{time}</Text>
            </View>
            <View style={[styles.summaryLine, styles.summaryTotal]}>
              <Text style={styles.summaryTotalLabel}>Total · {selected.duration}</Text>
              <Text style={styles.summaryTotalValue}>{total} DT</Text>
            </View>
          </View>
          <View style={styles.payment}>
            <Text style={styles.paymentTitle}>Payment</Text>
            {[
              ['Pay at the salon', 'Recommended'],
              ['Pay 20% deposit', ''],
            ].map(([label, hint], index) => (
              <View key={label} style={styles.paymentRow}>
                <View style={[styles.radio, index === 0 && styles.radioActive]} />
                <Text style={styles.paymentLabel}>{label}</Text>
                {hint ? <Text style={styles.paymentHint}>{hint}</Text> : null}
              </View>
            ))}
          </View>
          <Field
            label="ADD A NOTE OR INSPIRATION"
            placeholder={`Anything ${proFirstName} should know?`}
            value={note}
            onChangeText={setNote}
            multiline
            style={{ minHeight: 76, textAlignVertical: 'top' }}
          />
          <Text style={styles.policy}>
            Free cancellation up to 12 hours before your appointment.
          </Text>
        </>
      ) : null}

      <MessageSheet
        visible={askOpen}
        onClose={() => setAskOpen(false)}
        recipientName={proName}
        recipientPhone={pro?.phone || undefined}
        recipientAvatar={pro?.avatar_url || undefined}
        subtitle="Ask for another time"
        initialText={`Hi! Do you have a free slot for ${selected.name} on another day?`}
        thread={pro ? { proId: pro.id } : undefined}
      />
    </Screen>
  )
}

const styles = StyleSheet.create({
  topbar: {
    minHeight: 62,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...softShadow,
  },
  topTitle: { fontFamily: fonts.extrabold, fontSize: 15, color: colors.ink },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  footerLabel: { fontFamily: fonts.regular, fontSize: 9, color: colors.muted },
  footerTotal: { fontFamily: fonts.extrabold, fontSize: 18, color: colors.ink },
  footerDuration: { fontFamily: fonts.regular, fontSize: 10, color: colors.muted },
  eyebrow: { fontFamily: fonts.extrabold, fontSize: 10, letterSpacing: 1.2, color: colors.violet },
  title: { fontFamily: fonts.extrabold, fontSize: 24, letterSpacing: -0.5, color: colors.ink, marginTop: 7 },
  subtitle: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, marginTop: 7, marginBottom: 20 },
  service: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.white,
    borderRadius: 14,
    padding: 13,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  serviceChosen: { borderColor: colors.violet, backgroundColor: '#FAF9FF' },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: '#CAC8D2' },
  radioActive: { borderWidth: 6, borderColor: colors.violet },
  serviceName: { fontFamily: fonts.bold, fontSize: 12, color: colors.ink },
  serviceDuration: { fontFamily: fonts.regular, fontSize: 10, color: colors.muted, marginTop: 4 },
  servicePrice: { fontFamily: fonts.bold, fontSize: 12, color: colors.ink },
  addon: { backgroundColor: colors.white, borderRadius: 17, padding: 16, marginTop: 18 },
  addonTitle: { fontFamily: fonts.bold, fontSize: 13, color: colors.ink },
  addonRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 15 },
  check: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#CAC8D2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkActive: { backgroundColor: colors.violet, borderColor: colors.violet },
  addonLabel: { flex: 1, fontFamily: fonts.medium, fontSize: 11, color: colors.ink },
  addonPrice: { fontFamily: fonts.bold, fontSize: 11, color: colors.ink },
  date: {
    width: 62,
    height: 74,
    borderRadius: 14,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  dateActive: { backgroundColor: colors.ink },
  dateDay: { fontFamily: fonts.extrabold, fontSize: 9, color: colors.muted, letterSpacing: 0.5 },
  dateNumber: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.ink },
  dateDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.violet },
  timeHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 22, marginBottom: 10 },
  timeTitle: { fontFamily: fonts.bold, fontSize: 12, color: colors.ink },
  timeCount: { fontFamily: fonts.regular, fontSize: 9, color: colors.muted },
  times: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  time: {
    width: '31.5%',
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  timeActive: { backgroundColor: colors.violet, borderColor: colors.violet },
  timeText: { fontFamily: fonts.bold, fontSize: 11, color: colors.ink },
  emptySlots: {
    fontFamily: fonts.regular,
    fontSize: 11,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 14,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 14,
    marginTop: 20,
  },
  noticeTitle: { fontFamily: fonts.bold, fontSize: 10, color: colors.ink },
  noticeText: { fontFamily: fonts.regular, fontSize: 9, color: colors.muted, marginTop: 3 },
  summary: { backgroundColor: colors.white, borderRadius: 20, padding: 16, ...shadow },
  summaryPro: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  summaryAvatar: { width: 50, height: 50, borderRadius: 14 },
  summaryName: { fontFamily: fonts.bold, fontSize: 12, color: colors.ink },
  summaryAddress: { fontFamily: fonts.regular, fontSize: 9, color: colors.muted, marginTop: 3 },
  verified: {
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: colors.violet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedText: { fontFamily: fonts.bold, fontSize: 9, color: colors.white },
  summaryLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  summaryLabel: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted },
  summaryValue: { fontFamily: fonts.bold, fontSize: 11, color: colors.ink },
  summaryTotal: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 13,
    marginTop: 15,
  },
  summaryTotalLabel: { fontFamily: fonts.bold, fontSize: 12, color: colors.ink },
  summaryTotalValue: { fontFamily: fonts.extrabold, fontSize: 15, color: colors.ink },
  payment: { backgroundColor: colors.white, borderRadius: 16, padding: 16, marginTop: 12 },
  paymentTitle: { fontFamily: fonts.bold, fontSize: 12, color: colors.ink, marginBottom: 12 },
  paymentRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  paymentLabel: { fontFamily: fonts.medium, fontSize: 11, color: colors.ink },
  paymentHint: { fontFamily: fonts.bold, fontSize: 8, color: colors.green },
  policy: { fontFamily: fonts.regular, fontSize: 9, color: colors.muted, textAlign: 'center', marginTop: 14 },
})
