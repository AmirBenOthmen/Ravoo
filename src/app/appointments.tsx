import { useRouter } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Linking, StyleSheet, Text, View } from 'react-native'

import { Screen } from '../components/layout'
import { MessageSheet, ReviewSheet } from '../components/sheets'
import { Button, EmptyState, Icon, IconButton, StatusBadge } from '../components/ui'
import { toMinutes, weekDays, weekdayName } from '../lib/dates'
import { useStore } from '../lib/store'
import { colors, fonts, radius, softShadow } from '../lib/theme'
import type { Appt } from '../lib/types'

const TABS = ['Upcoming', 'Past', 'Cancelled'] as const
type Tab = (typeof TABS)[number]

const TAB_STATUS: Record<Tab, Appt['status'][]> = {
  Upcoming: ['Pending', 'Confirmed', 'In progress'],
  Past: ['Done'],
  Cancelled: ['Cancelled', 'No-show'],
}

export default function AppointmentsScreen() {
  const { appts, pros, authenticated, currentUser, clientData, requestAuth, go, showToast, upsertAppt } =
    useStore()
  const router = useRouter()
  const [tab, setTab] = useState<Tab>('Upcoming')
  const [messageTarget, setMessageTarget] = useState<{
    proId?: string
    proName: string
    proPhone?: string
    proAvatar?: string
    subtitle: string
    initialText?: string
  } | null>(null)
  const [reviewTarget, setReviewTarget] = useState<{
    proId: string
    proName: string
    proAvatar?: string
    serviceName?: string
  } | null>(null)

  // Direct visits to /appointments should prompt sign-in like the tab bar does.
  useEffect(() => {
    if (!authenticated) requestAuth('appointments')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authenticated])

  const clientName = clientData.name || currentUser?.fullName || 'Guest'

  const proFor = (proId?: string) => pros.find((pro) => pro.id === proId)
  const proName = (proId?: string) => {
    const pro = proFor(proId)
    return pro?.owner_name || pro?.business_name || 'your pro'
  }

  // The store only holds bookings made by the signed-in client.
  const mine = useMemo(() => appts.filter((appt) => appt.kind !== 'block'), [appts])

  const dayRank = (day: string) => {
    const index = weekDays.indexOf(day)
    return index >= 0 ? index : 99
  }
  const filtered = mine
    .filter((appt) => TAB_STATUS[tab].includes(appt.status))
    .sort((a, b) => dayRank(a.day) - dayRank(b.day) || toMinutes(a.time) - toMinutes(b.time))

  return (
    <Screen
      current="appointments"
      nav="client"
      title="Appointments"
      topAction={
        <IconButton
          icon="plus"
          size={22}
          background={colors.violetSoft}
          color={colors.violet}
          onPress={() => go('search')}
          label="Find a professional"
        />
      }
      contentStyle={{ paddingHorizontal: 18 }}
    >
      <View style={styles.tabs}>
        {TABS.map((item) => {
          const active = tab === item
          const count =
            item === 'Upcoming'
              ? mine.filter((appt) => TAB_STATUS.Upcoming.includes(appt.status)).length
              : null
          return (
            <Text
              key={item}
              onPress={() => setTab(item)}
              style={[styles.tab, active && styles.tabActive]}
            >
              {item}
              {count !== null ? ` (${count})` : ''}
            </Text>
          )
        })}
      </View>

      {filtered.length === 0 ? (
        <EmptyState
          icon="calendar"
          title={`No ${tab.toLowerCase()} appointments`}
          description={
            tab === 'Upcoming'
              ? `No bookings yet for ${clientName.split(' ')[0]}. Find a pro and grab a slot.`
              : `Nothing in ${tab.toLowerCase()} right now.`
          }
          action="Explore professionals"
          onAction={() => go('search')}
        />
      ) : (
        <View style={{ gap: 10 }}>
          {filtered.map((appt) => (
            <View key={String(appt.id)} style={styles.card}>
              <View style={styles.date}>
                <Text style={styles.dateNumber}>
                  {appt.day.split(' ')[1] ?? '—'}
                </Text>
                <Text style={styles.dateMonth}>
                  {(appt.day.split(' ')[0] ?? '').toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <StatusBadge status={appt.status} />
                <Text style={styles.service}>{appt.service}</Text>
                <Text style={styles.meta}>
                  {weekdayName(appt.day)} · {appt.time} · {appt.price} DT
                </Text>
                {appt.note ? (
                  <Text style={styles.note} numberOfLines={2}>
                    “{appt.note}”
                  </Text>
                ) : null}
                <View style={styles.actions}>
                  <Button
                    label="Directions"
                    variant="soft"
                    small
                    onPress={() => {
                      const pro = proFor(appt.pro_id)
                      const addr = pro?.address || pro?.city
                      if (!addr) {
                        showToast('Address not available')
                        return
                      }
                      Linking.openURL(
                        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`,
                      ).catch(() => showToast(addr))
                    }}
                  />
                  <Button
                    label="Message"
                    variant="ghost"
                    small
                    onPress={() => {
                      const pro = proFor(appt.pro_id)
                      setMessageTarget({
                        proId: appt.pro_id,
                        proName: proName(appt.pro_id),
                        proPhone: pro?.phone || '',
                        proAvatar: pro?.avatar_url || '',
                        subtitle: `${appt.service} · ${appt.day} at ${appt.time}`,
                      })
                    }}
                  />
                  {tab === 'Upcoming' && ['Pending', 'Confirmed'].includes(appt.status) ? (
                    <Button
                      label="Cancel"
                      variant="ghost"
                      small
                      style={{ borderColor: colors.line }}
                      onPress={() => {
                        upsertAppt({ ...appt, status: 'Cancelled' })
                        showToast('Appointment cancelled')
                      }}
                    />
                  ) : null}
                  {tab === 'Past' ? (
                    <Button
                      label="Review"
                      variant="soft"
                      small
                      icon="star"
                      onPress={() => {
                        const pro = proFor(appt.pro_id)
                        setReviewTarget({
                          proId: appt.pro_id || '',
                          proName: proName(appt.pro_id),
                          proAvatar: pro?.avatar_url || '',
                          serviceName: appt.service,
                        })
                      }}
                    />
                  ) : null}
                </View>
              </View>
            </View>
          ))}
        </View>
      )}

      {tab === 'Upcoming' && filtered.length > 0 ? (
        <View style={styles.late}>
          <View style={styles.lateIcon}>
            <Icon name="clock" size={17} color={colors.violet} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.lateTitle}>Running late?</Text>
            <Text style={styles.lateText}>
              Let your professional know with one tap.
            </Text>
          </View>
          <Button
            label="Notify"
            variant="soft"
            small
            onPress={() => {
              const target = filtered[0]
              const pro = proFor(target?.pro_id)
              setMessageTarget({
                proId: target?.pro_id,
                proName: proName(target?.pro_id),
                proPhone: pro?.phone || '',
                proAvatar: pro?.avatar_url || '',
                subtitle: `${target?.service} · Today at ${target?.time}`,
                initialText: 'Running 10 minutes late! 🏃 Sorry for the delay.',
              })
            }}
          />
        </View>
      ) : null}

      <Button
        label="Back to home"
        variant="ghost"
        wide
        style={{ marginTop: 18 }}
        onPress={() => router.replace('/home')}
      />

      <MessageSheet
        visible={messageTarget !== null}
        onClose={() => setMessageTarget(null)}
        recipientName={messageTarget?.proName || ''}
        recipientPhone={messageTarget?.proPhone}
        recipientAvatar={messageTarget?.proAvatar}
        subtitle={messageTarget?.subtitle}
        initialText={messageTarget?.initialText}
        thread={messageTarget?.proId ? { proId: messageTarget.proId } : undefined}
        isPro={false}
      />

      <ReviewSheet
        visible={reviewTarget !== null}
        onClose={() => setReviewTarget(null)}
        proId={reviewTarget?.proId || ''}
        proName={reviewTarget?.proName || ''}
        proAvatar={reviewTarget?.proAvatar}
        serviceName={reviewTarget?.serviceName}
      />
    </Screen>
  )
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    marginBottom: 18,
  },
  tab: {
    flex: 1,
    textAlign: 'center',
    paddingVertical: 11,
    fontFamily: fonts.bold,
    fontSize: 11,
    color: colors.muted,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: { color: colors.ink, borderBottomColor: colors.violet },
  card: {
    flexDirection: 'row',
    gap: 13,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: 13,
    ...softShadow,
  },
  date: {
    width: 52,
    height: 58,
    borderRadius: 13,
    backgroundColor: colors.violetSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateNumber: { fontFamily: fonts.extrabold, fontSize: 19, color: colors.violet },
  dateMonth: { fontFamily: fonts.bold, fontSize: 8, color: colors.violet, marginTop: 1 },
  service: { fontFamily: fonts.bold, fontSize: 13, color: colors.ink, marginTop: 7 },
  meta: { fontFamily: fonts.regular, fontSize: 10, color: colors.muted, marginTop: 4 },
  note: { fontFamily: fonts.regular, fontSize: 9, color: colors.muted, marginTop: 6, fontStyle: 'italic' },
  actions: { flexDirection: 'row', gap: 6, marginTop: 10 },
  late: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 12,
    marginTop: 18,
    ...softShadow,
  },
  lateIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.violetSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lateTitle: { fontFamily: fonts.bold, fontSize: 10, color: colors.ink },
  lateText: { fontFamily: fonts.regular, fontSize: 8, color: colors.muted, marginTop: 3 },
})
