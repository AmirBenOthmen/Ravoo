import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'

import { Screen } from '../../components/layout'
import { ApptRow, EarnCard, Metric } from '../../components/parts'
import { ApptSheet, ProBookingSheet } from '../../components/sheets'
import { Button, ToggleInline } from '../../components/ui'
import { headerDate, todayLabel, weekDays } from '../../lib/dates'
import { photos, weeklyCapacity } from '../../lib/demo'
import { earning, occupancy } from '../../lib/metrics'
import { useStore } from '../../lib/store'
import { colors, fonts, radius, softShadow } from '../../lib/theme'
import type { Appt } from '../../lib/types'

export default function ProDashboardScreen() {
  const { appts, pro, paused, setPaused, go, showToast, upsertAppt, identity } = useStore()
  const router = useRouter()
  const [detail, setDetail] = useState<Appt | null>(null)
  const [sheet, setSheet] = useState<{ mode: 'booking' | 'block'; initial?: Appt | null } | null>(
    null,
  )

  const live = appts.filter((appt) => appt.status !== 'Cancelled')
  const todayList = live
    .filter((appt) => appt.day === todayLabel)
    .sort((a, b) => a.time.localeCompare(b.time))
  const requests = appts
    .filter((appt) => appt.status === 'Pending')
    .sort((a, b) => a.time.localeCompare(b.time))

  const perDay = weekDays.map((day) =>
    earning(live.filter((appt) => appt.day === day)),
  )
  const weeklyTotal = perDay.reduce((sum, value) => sum + value, 0)
  const max = Math.max(...perDay, 1)
  const openRate = occupancy(live, weeklyCapacity)
  const proRecord = pro
  const firstName = (
    proRecord?.owner_name ||
    proRecord?.business_name ||
    identity.name ||
    'there'
  ).split(' ')[0]
  const avatar = proRecord?.avatar_url || photos.portrait

  return (
    <Screen
      current="dashboard"
      nav="pro"
      topBar={false}
      contentStyle={{ paddingHorizontal: 18, paddingTop: 24 }}
    >
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>{headerDate}</Text>
          <Text style={styles.greeting}>Hi {firstName} ✂️</Text>
        </View>
        <Pressable onPress={() => go('proProfile')}>
          <Image source={{ uri: avatar }} style={styles.avatar} />
        </Pressable>
      </View>

      <EarnCard
        label="Today"
        amount={earning(todayList)}
        sub={`${todayList.filter((appt) => !appt.kind).length} appointments today`}
      />

      <View style={styles.metrics}>
        <Metric
          icon="chart"
          value={`${weeklyTotal} DT`}
          label="this week"
          onPress={() => go('finances')}
        />
        <Metric
          icon="clock"
          value={`${openRate}%`}
          label="occupancy"
          onPress={() => go('agenda')}
        />
        <Metric
          icon="user"
          value={paused ? 'Paused' : 'Open'}
          label="bookings"
          onPress={() => go('clients')}
        />
      </View>

      <View style={styles.pauseRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.pauseTitle}>Pause bookings</Text>
          <Text style={styles.pauseText}>
            {paused
              ? "Clients can't book new slots right now"
              : 'Temporarily hide available slots'}
          </Text>
        </View>
        <ToggleInline
          value={paused}
          onChange={(value) => {
            setPaused(value)
            showToast(value ? 'Bookings paused' : 'Bookings reopened')
          }}
        />
      </View>

      <View style={styles.quickGrid}>
        {[
          { icon: 'plus' as const, label: 'Add booking', onPress: () => setSheet({ mode: 'booking' }) },
          { icon: 'grid' as const, label: 'Post work', onPress: () => go('portfolio') },
          { icon: 'clock' as const, label: 'Block time', onPress: () => setSheet({ mode: 'block' }) },
          { icon: 'user' as const, label: 'Clients', onPress: () => go('clients') },
        ].map((item) => (
          <Pressable
            key={item.label}
            onPress={item.onPress}
            style={({ pressed }) => [styles.quick, pressed && { opacity: 0.75 }]}
          >
            <View style={styles.quickIcon}>
              <Text style={styles.quickGlyph}>+</Text>
            </View>
            <Text style={styles.quickLabel}>{item.label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>New booking requests</Text>
        {requests.length > 0 ? (
          <View style={styles.countPill}>
            <Text style={styles.countText}>{requests.length}</Text>
          </View>
        ) : null}
      </View>

      {requests.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>
            You’re all caught up. New requests will appear here.
          </Text>
        </View>
      ) : (
        <View style={{ gap: 9 }}>
          {requests.map((request) => (
            <View key={String(request.id)} style={styles.request}>
              <Pressable style={{ flex: 1 }} onPress={() => setDetail(request)}>
                <Text style={styles.requestName}>{request.client}</Text>
                <Text style={styles.requestMeta}>
                  {request.service} · {request.day} · {request.time} · {request.price} DT
                </Text>
              </Pressable>
              <Button
                label="Decline"
                variant="soft"
                small
                onPress={() => {
                  upsertAppt({ ...request, status: 'Cancelled' })
                  showToast('Request declined')
                }}
              />
              <Button
                label="Accept"
                small
                onPress={() => {
                  upsertAppt({ ...request, status: 'Confirmed' })
                  showToast(`${request.client} confirmed`)
                }}
              />
            </View>
          ))}
        </View>
      )}

      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>Today’s schedule</Text>
        <Pressable onPress={() => go('agenda')}>
          <Text style={styles.sectionAction}>See agenda</Text>
        </Pressable>
      </View>

      <View style={{ gap: 7 }}>
        {todayList.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No appointments today.</Text>
          </View>
        ) : (
          todayList.map((appt) => (
            <ApptRow key={String(appt.id)} appt={appt} onPress={() => setDetail(appt)} />
          ))
        )}
      </View>

      <View style={styles.chart}>
        <View style={styles.chartHead}>
          <Text style={styles.sectionTitle}>Weekly revenue</Text>
          <Pressable onPress={() => go('finances')}>
            <Text style={styles.sectionAction}>Earnings</Text>
          </Pressable>
        </View>
        <View style={styles.bars}>
          {perDay.map((value, index) => (
            <View key={weekDays[index]} style={styles.barSlot}>
              <View
                style={[
                  styles.bar,
                  {
                    height: `${Math.max(6, (value / max) * 100)}%`,
                    backgroundColor:
                      weekDays[index] === todayLabel ? colors.violet : '#DDD8F2',
                  },
                ]}
              />
            </View>
          ))}
        </View>
        <View style={styles.chartLabels}>
          {weekDays.map((day) => (
            <Text key={day} style={styles.chartLabel}>
              {day.charAt(0)}
            </Text>
          ))}
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginTop: 18, paddingBottom: 6 }}>
        <Button
          label="View public page"
          variant="soft"
          small
          onPress={() => (pro ? router.push(`/pro/${pro.slug}` as never) : go('proProfile'))}
        />
        <Button label="Manage hours" variant="soft" small onPress={() => go('availability')} />
        <Button label="Portfolio" variant="soft" small onPress={() => go('portfolio')} />
      </ScrollView>

      <ApptSheet
        appt={detail}
        onClose={() => setDetail(null)}
        onEdit={(appt) => {
          setDetail(null)
          setSheet({ mode: appt.kind === 'block' ? 'block' : 'booking', initial: appt })
        }}
      />
      <ProBookingSheet
        visible={sheet !== null}
        mode={sheet?.mode ?? 'booking'}
        initial={sheet?.initial ?? null}
        onClose={() => setSheet(null)}
      />
    </Screen>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  eyebrow: { fontFamily: fonts.extrabold, fontSize: 10, letterSpacing: 1.2, color: colors.violet },
  greeting: {
    fontFamily: fonts.extrabold,
    fontSize: 23,
    letterSpacing: -0.6,
    color: colors.ink,
    marginTop: 5,
  },
  avatar: { width: 46, height: 46, borderRadius: 23, borderWidth: 2, borderColor: colors.white },
  metrics: { flexDirection: 'row', gap: 8, marginTop: 10 },
  pauseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: 13,
    marginTop: 12,
  },
  pauseTitle: { fontFamily: fonts.bold, fontSize: 10, color: colors.ink },
  pauseText: { fontFamily: fonts.regular, fontSize: 8, color: colors.muted, marginTop: 3 },
  quickGrid: { flexDirection: 'row', gap: 8, marginTop: 12 },
  quick: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: radius.md,
    paddingVertical: 13,
    alignItems: 'center',
    gap: 7,
    ...softShadow,
  },
  quickIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: colors.violetSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickGlyph: { fontFamily: fonts.bold, fontSize: 16, color: colors.violet },
  quickLabel: { fontFamily: fonts.bold, fontSize: 8, color: colors.ink, textAlign: 'center' },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 22,
    marginBottom: 11,
  },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  sectionAction: { fontFamily: fonts.bold, fontSize: 10, color: colors.violet },
  countPill: {
    backgroundColor: colors.violet,
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  countText: { fontFamily: fonts.extrabold, fontSize: 8, color: colors.white },
  empty: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: 16,
    alignItems: 'center',
  },
  emptyText: { fontFamily: fonts.regular, fontSize: 10, color: colors.muted, textAlign: 'center' },
  request: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: 12,
  },
  requestName: { fontFamily: fonts.bold, fontSize: 11, color: colors.ink },
  requestMeta: { fontFamily: fonts.regular, fontSize: 8, color: colors.muted, marginTop: 4 },
  chart: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: 15,
    marginTop: 20,
    ...softShadow,
  },
  chartHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 7, height: 90, marginTop: 14 },
  barSlot: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  bar: { borderRadius: 5, width: '100%' },
  chartLabels: { flexDirection: 'row', gap: 7, marginTop: 7 },
  chartLabel: {
    flex: 1,
    textAlign: 'center',
    fontFamily: fonts.semibold,
    fontSize: 8,
    color: colors.muted,
  },
})
