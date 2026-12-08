import { useRouter } from 'expo-router'
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native'

import { Screen } from '../../components/layout'
import { Button, Icon } from '../../components/ui'
import { longDay, toMinutes, todayLabel, weekDates, weekDays } from '../../lib/dates'
import { photos } from '../../lib/demo'
import { useStore } from '../../lib/store'
import { colors, fonts, radius, softShadow } from '../../lib/theme'

export default function SuccessScreen() {
  const { lastBooking, clientData, currentUser, go, showToast, pros } = useStore()
  const router = useRouter()

  const booking = lastBooking
  const firstName = (currentUser?.fullName || clientData.name || 'there').split(' ')[0]
  const price = booking?.price ?? 0
  const day = booking?.day ?? todayLabel
  const time = booking?.time ?? ''
  const service = booking?.service ?? 'Your appointment'
  const pro = pros.find((item) => item.id === booking?.pro_id)
  const proName = pro?.owner_name || pro?.business_name || 'your pro'
  const proFirstName = proName.split(' ')[0]
  const proAvatar = pro?.avatar_url || photos.portrait

  /** Opens a pre-filled Google Calendar event (works on web and phones). */
  const addToCalendar = () => {
    const index = weekDays.indexOf(day)
    const minutes = toMinutes(time)
    if (index < 0 || minutes < 0) {
      showToast('Could not read the appointment date')
      return
    }
    const start = new Date(weekDates[index])
    start.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0)
    const end = new Date(start.getTime() + 60 * 60_000)
    const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: `${service} with ${proName}`,
      dates: `${stamp(start)}/${stamp(end)}`,
      details: 'Booked on Ravoo',
      location: pro?.address || pro?.city || '',
    })
    Linking.openURL(`https://calendar.google.com/calendar/render?${params}`).catch(() =>
      showToast('Could not open your calendar'),
    )
  }

  const openDirections = () => {
    const address = pro?.address || pro?.city
    if (!address) {
      showToast('Address not available')
      return
    }
    Linking.openURL(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`,
    ).catch(() => showToast(address))
  }

  return (
    <Screen nav={false} topBar={false} bottomInset={24} contentStyle={styles.page}>
      <View style={styles.art}>
        <View style={styles.ring} />
        <View style={styles.check}>
          <Icon name="check" size={38} color={colors.white} />
        </View>
      </View>

      <Text style={styles.eyebrow}>
        {booking?.status === 'Confirmed' ? 'BOOKING CONFIRMED' : 'BOOKING REQUEST SENT'}
      </Text>
      <Text style={styles.title}>You’re all set, {firstName}!</Text>
      <Text style={styles.subtitle}>
        {booking?.status === 'Confirmed'
          ? `${proFirstName} is expecting you on ${longDay(day)} at ${time}.`
          : `${proFirstName} will confirm your visit on ${longDay(day)} at ${time}. You'll see it in Bookings.`}
      </Text>

      <View style={styles.ticket}>
        <View style={styles.ticketHead}>
          <Image source={{ uri: proAvatar }} style={styles.avatar} />
          <View style={{ flex: 1 }}>
            <Text style={styles.service}>{service}</Text>
            <Text style={styles.with}>with {proName}</Text>
          </View>
        </View>
        <View style={styles.details}>
          {[
            ['DATE', longDay(day)],
            ['TIME', time],
            ['TOTAL', `${price} DT`],
          ].map(([label, value]) => (
            <View key={label} style={styles.detail}>
              <Text style={styles.detailLabel}>{label}</Text>
              <Text style={styles.detailValue}>{value}</Text>
            </View>
          ))}
        </View>
        <View style={styles.perforation}>
          {Array.from({ length: 22 }).map((_, index) => (
            <View key={index} style={styles.perfDot} />
          ))}
        </View>
        <Pressable
          style={styles.ticketFoot}
          onPress={addToCalendar}
        >
          <Icon name="calendar" size={16} color={colors.violet} />
          <Text style={styles.ticketFootText}>Add to calendar</Text>
          <Icon name="chevron" size={14} color={colors.muted} />
        </Pressable>
      </View>

      <Button
        label="View my appointments"
        wide
        icon="calendar"
        style={{ marginTop: 18 }}
        onPress={() => go('appointments')}
      />
      <Button
        label="Get directions"
        variant="soft"
        wide
        icon="pin"
        style={{ marginTop: 9 }}
        onPress={openDirections}
      />
      <Pressable
        onPress={() => router.replace('/home')}
        style={{ paddingTop: 18, alignItems: 'center' }}
      >
        <Text style={styles.backHome}>Back to home</Text>
      </Pressable>
    </Screen>
  )
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 22, paddingTop: 18 },
  art: { height: 150, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  ring: {
    position: 'absolute',
    width: 132,
    height: 132,
    borderRadius: 66,
    backgroundColor: colors.violetSoft,
  },
  check: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.violet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    fontFamily: fonts.extrabold,
    fontSize: 10,
    letterSpacing: 1.3,
    color: colors.violet,
    textAlign: 'center',
  },
  title: {
    fontFamily: fonts.extrabold,
    fontSize: 25,
    letterSpacing: -0.6,
    color: colors.ink,
    textAlign: 'center',
    marginTop: 8,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 19,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 20,
  },
  ticket: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: 16,
    ...softShadow,
  },
  ticketHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 52, height: 52, borderRadius: 15 },
  service: { fontFamily: fonts.bold, fontSize: 13, color: colors.ink },
  with: { fontFamily: fonts.regular, fontSize: 10, color: colors.muted, marginTop: 4 },
  details: {
    flexDirection: 'row',
    backgroundColor: colors.canvas,
    borderRadius: 13,
    paddingVertical: 12,
    marginTop: 14,
  },
  detail: { flex: 1, alignItems: 'center' },
  detailLabel: { fontFamily: fonts.bold, fontSize: 7, letterSpacing: 0.6, color: colors.muted },
  detailValue: { fontFamily: fonts.bold, fontSize: 10, color: colors.ink, marginTop: 4 },
  perforation: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
    marginHorizontal: -18,
  },
  perfDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: colors.line },
  ticketFoot: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  ticketFootText: { flex: 1, fontFamily: fonts.bold, fontSize: 10, color: colors.ink },
  backHome: { fontFamily: fonts.semibold, fontSize: 10, color: colors.muted },
})
