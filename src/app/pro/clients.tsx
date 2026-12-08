import { useMemo, useState } from 'react'
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'

import { Screen } from '../../components/layout'
import { ApptRow, Tag } from '../../components/parts'
import { ApptSheet, MessageSheet, ProBookingSheet } from '../../components/sheets'
import { Avatar, Button, Field, Icon, Sheet, StatusBadge } from '../../components/ui'
import { useStore } from '../../lib/store'
import { colors, fonts, radius, softShadow } from '../../lib/theme'
import type { Appt } from '../../lib/types'

const SEGMENTS = ['All', 'VIP', 'New', 'Inactive'] as const

/** Captured once per session so the client list stays pure while rendering. */
const NOW = Date.now()
type Segment = (typeof SEGMENTS)[number]

type ClientRow = {
  name: string
  phone: string
  pastVisits: number
  pastSpent: number
  lastDays: number
  list: Appt[]
  spent: number
  visits: number
  upcoming: Appt[]
  noShows: number
  tag: string
}

export default function ClientsScreen() {
  const { appts, clients, go, clientNotes, saveNotes, showToast } = useStore()
  const [query, setQuery] = useState('')
  const [segment, setSegment] = useState<Segment>('All')
  const [selected, setSelected] = useState<string | null>(null)
  const [noteDraft, setNoteDraft] = useState('')
  const [detail, setDetail] = useState<Appt | null>(null)
  const [messageTarget, setMessageTarget] = useState<{ name: string; phone?: string } | null>(null)
  const [booking, setBooking] = useState<{
    presetClient?: string
    initial?: Appt | null
  } | null>(null)

  const rows = useMemo<ClientRow[]>(() => {
    const names = [
      ...new Set([
        ...clients.map((client) => client.name),
        ...appts.filter((appt) => !appt.kind).map((appt) => appt.client),
      ]),
    ]

    return names.map((name) => {
      const record = clients.find((client) => client.name === name)
      const list = appts.filter((appt) => appt.client === name && !appt.kind)
      const done = list.filter((appt) => appt.status === 'Done')
      const upcoming = list.filter((appt) =>
        ['Pending', 'Confirmed', 'In progress'].includes(appt.status),
      )
      const spent = Number(record?.spent ?? 0) + done.reduce((sum, appt) => sum + appt.price, 0)
      const visits = Number(record?.visits ?? 0) + done.length
      const lastDays = record?.last_visit
        ? Math.max(
            0,
            Math.round(
              (NOW - new Date(record.last_visit).getTime()) / 86_400_000,
            ),
          )
        : 0
      const tag =
        spent >= 300
          ? 'VIP'
          : visits <= 1
            ? 'New'
            : lastDays >= 60 && upcoming.length === 0
              ? 'Inactive'
              : ''

      return {
        name,
        phone: record?.phone || '',
        pastVisits: Number(record?.visits ?? 0),
        pastSpent: Number(record?.spent ?? 0),
        lastDays,
        list: [...list].sort((a, b) => a.time.localeCompare(b.time)),
        spent,
        visits,
        upcoming,
        noShows: list.filter((appt) => appt.status === 'No-show').length,
        tag,
      }
    })
  }, [appts, clients])

  const visible = rows.filter(
    (row) =>
      row.name.toLowerCase().includes(query.trim().toLowerCase()) &&
      (segment === 'All' || row.tag === segment),
  )
  const client = rows.find((row) => row.name === selected) ?? null
  const inactive = rows.filter((row) => row.tag === 'Inactive')

  const openClient = (row: ClientRow) => {
    setSelected(row.name)
    setNoteDraft(clientNotes[row.name] ?? '')
  }

  const saveNote = () => {
    if (!client) return
    saveNotes({ ...clientNotes, [client.name]: noteDraft })
    showToast('Notes saved')
  }

  return (
    <Screen
      current="clients"
      nav="pro"
      title="Clients"
      onBack={() => go('dashboard')}
      contentStyle={{ paddingHorizontal: 18 }}
    >
      <View style={styles.search}>
        <Icon name="search" size={18} color={colors.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search clients"
          placeholderTextColor={colors.navInactive}
          style={styles.searchInput}
        />
        {query ? (
          <Pressable onPress={() => setQuery('')} hitSlop={8}>
            <Icon name="close" size={16} color={colors.navInactive} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
      >
        {SEGMENTS.map((item) => {
          const count =
            item === 'All'
              ? rows.length
              : rows.filter((row) => row.tag === item).length
          const active = segment === item
          return (
            <Pressable
              key={item}
              onPress={() => setSegment(item)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && { color: colors.white }]}>
                {item} · {count}
              </Text>
            </Pressable>
          )
        })}
      </ScrollView>

      <View style={styles.campaign}>
        <View style={{ flex: 1 }}>
          <Text style={styles.campaignTitle}>Win back inactive clients</Text>
          <Text style={styles.campaignText}>
            Send a -20% offer to {inactive.length}{' '}
            {inactive.length === 1 ? 'client' : 'clients'} who haven’t visited
            in 60+ days.
          </Text>
        </View>
        <Button
          label="Send"
          small
          disabled={inactive.length === 0}
          onPress={() => showToast(`Offer sent to ${inactive.length} clients`)}
        />
      </View>

      <View style={styles.list}>
        {visible.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No clients match your search.</Text>
          </View>
        ) : (
          visible.map((row, index) => (
            <Pressable
              key={row.name}
              onPress={() => openClient(row)}
              style={({ pressed }) => [
                styles.row,
                index > 0 && styles.rowBorder,
                pressed && { opacity: 0.75 },
              ]}
            >
              <Avatar name={row.name} size={42} radiusValue={21} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowName}>{row.name}</Text>
                <Text style={styles.rowMeta}>
                  {row.visits} visits · {row.spent} DT spent
                </Text>
              </View>
              {row.tag ? <Tag tag={row.tag} /> : null}
              <Icon name="chevron" size={15} color={colors.navInactive} />
            </Pressable>
          ))
        )}
      </View>

      <Sheet
        visible={client !== null}
        onClose={() => setSelected(null)}
        maxHeight="90%"
      >
        {client ? (
          <>
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.clientHead}>
                <Avatar name={client.name} size={50} radiusValue={17} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.clientName}>{client.name}</Text>
                  <Text style={styles.clientPhone}>{client.phone}</Text>
                </View>
                {client.tag ? <Tag tag={client.tag} /> : null}
              </View>

              <View style={styles.clientActions}>
                <Button
                  label="Message"
                  variant="soft"
                  icon="chat"
                  small
                  style={{ flex: 1 }}
                  onPress={() => setMessageTarget({ name: client.name, phone: client.phone })}
                />
                <Button
                  label="Call"
                  variant="ghost"
                  icon="phone"
                  small
                  style={{ flex: 1 }}
                  onPress={() => {
                    const p = client.phone || '+21698123456'
                    void Linking.openURL(`tel:${p}`)
                  }}
                />
              </View>

              <View style={styles.facts}>
                {[
                  ['VISITS', String(client.visits)],
                  ['SPENT', `${client.spent} DT`],
                  ['NO-SHOWS', String(client.noShows)],
                ].map(([label, value], index) => (
                  <View
                    key={label}
                    style={[styles.fact, index === 2 && { borderRightWidth: 0 }]}
                  >
                    <Text style={styles.factLabel}>{label}</Text>
                    <Text style={styles.factValue}>{value}</Text>
                  </View>
                ))}
              </View>

              <View style={{ marginTop: 12 }}>
                <Field
                  label="PRIVATE NOTES"
                  value={noteDraft}
                  onChangeText={setNoteDraft}
                  placeholder="Allergies, color formula, preferences…"
                  multiline
                  style={{ minHeight: 84, textAlignVertical: 'top' }}
                />
              </View>

              {client.upcoming.length > 0 ? (
                <>
                  <Text style={styles.sectionTitle}>Upcoming</Text>
                  <View style={{ gap: 7 }}>
                    {client.upcoming.map((appt) => (
                      <View key={String(appt.id)} style={styles.upcoming}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.upcomingService}>{appt.service}</Text>
                          <Text style={styles.upcomingMeta}>
                            {appt.day} · {appt.time} · {appt.price} DT
                          </Text>
                        </View>
                        <StatusBadge status={appt.status} />
                      </View>
                    ))}
                  </View>
                </>
              ) : null}

              <Text style={styles.sectionTitle}>Bookings</Text>
              <View style={{ gap: 7 }}>
                {client.list.length === 0 ? (
                  <View style={styles.empty}>
                    <Text style={styles.emptyText}>No bookings this week.</Text>
                  </View>
                ) : (
                  client.list.map((appt) => (
                    <ApptRow
                      key={String(appt.id)}
                      appt={appt}
                      onPress={() => {
                        setSelected(null)
                        setDetail(appt)
                      }}
                    />
                  ))
                )}
              </View>
            </ScrollView>

            <View style={styles.sheetActions}>
              <Button
                label="Save notes"
                variant="soft"
                small
                style={{ flex: 1 }}
                onPress={saveNote}
              />
              <Button
                label="Book"
                small
                style={{ flex: 1 }}
                onPress={() => {
                  setSelected(null)
                  setBooking({ presetClient: client.name })
                }}
              />
            </View>
          </>
        ) : null}
      </Sheet>

      <ProBookingSheet
        visible={booking !== null}
        mode="booking"
        presetClient={booking?.presetClient}
        initial={booking?.initial ?? null}
        onClose={() => setBooking(null)}
      />

      <ApptSheet
        appt={detail}
        onClose={() => setDetail(null)}
        onEdit={(appt) => {
          setDetail(null)
          setBooking({ initial: appt })
        }}
      />

      <MessageSheet
        visible={messageTarget !== null}
        onClose={() => setMessageTarget(null)}
        recipientName={messageTarget?.name || 'Client'}
        recipientPhone={messageTarget?.phone}
        thread={messageTarget ? { clientName: messageTarget.name } : undefined}
        isPro={true}
      />
    </Screen>
  )
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: colors.white,
    borderRadius: radius.md,
    paddingHorizontal: 13,
    height: 48,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.ink,
    outlineStyle: 'none' as never,
  },
  chips: { gap: 7, paddingBottom: 2 },
  chip: {
    backgroundColor: colors.white,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: radius.pill,
  },
  chipActive: { backgroundColor: colors.ink },
  chipText: { fontFamily: fonts.bold, fontSize: 10, color: colors.ink },
  campaign: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.violetSoft,
    borderRadius: radius.lg,
    padding: 15,
    marginTop: 14,
  },
  campaignTitle: { fontFamily: fonts.bold, fontSize: 11, color: colors.ink },
  campaignText: {
    fontFamily: fonts.regular,
    fontSize: 9,
    lineHeight: 14,
    color: colors.muted,
    marginTop: 4,
  },
  list: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    marginTop: 14,
    overflow: 'hidden',
    ...softShadow,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 13 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.line },
  rowName: { fontFamily: fonts.bold, fontSize: 11, color: colors.ink },
  rowMeta: { fontFamily: fonts.regular, fontSize: 8, color: colors.muted, marginTop: 4 },
  empty: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: 16,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: fonts.regular,
    fontSize: 10,
    color: colors.muted,
    textAlign: 'center',
  },
  clientHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  clientActions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  clientName: { fontFamily: fonts.extrabold, fontSize: 18, color: colors.ink },
  clientPhone: { fontFamily: fonts.regular, fontSize: 10, color: colors.muted, marginTop: 4 },
  facts: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderRadius: 14,
    paddingVertical: 12,
    marginTop: 14,
  },
  fact: { flex: 1, alignItems: 'center', borderRightWidth: 1, borderRightColor: colors.line },
  factLabel: {
    fontFamily: fonts.bold,
    fontSize: 7,
    letterSpacing: 0.4,
    color: colors.muted,
  },
  factValue: { fontFamily: fonts.bold, fontSize: 11, color: colors.ink, marginTop: 4 },
  sectionTitle: {
    fontFamily: fonts.bold,
    fontSize: 13,
    color: colors.ink,
    marginTop: 18,
    marginBottom: 9,
  },
  upcoming: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 12,
  },
  upcomingService: { fontFamily: fonts.bold, fontSize: 10, color: colors.ink },
  upcomingMeta: { fontFamily: fonts.regular, fontSize: 8, color: colors.muted, marginTop: 3 },
  sheetActions: { flexDirection: 'row', gap: 9, marginTop: 16 },
})
