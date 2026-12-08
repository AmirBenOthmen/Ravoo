import * as ImagePicker from 'expo-image-picker'
import { useState } from 'react'
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'

import { Screen } from '../../components/layout'
import { ServicePricingSheet } from '../../components/sheets'
import { Button, Field, Icon, Sheet, type IconName } from '../../components/ui'
import { photos, weeklyCapacity } from '../../lib/demo'
import { occupancy } from '../../lib/metrics'
import { useStore } from '../../lib/store'
import { colors, fonts, radius, softShadow } from '../../lib/theme'
import type { Identity } from '../../lib/types'

const SETTINGS: { title: string; icon: IconName }[] = [
  { title: 'Shop info & photos', icon: 'home' },
  { title: 'Services & prices', icon: 'scissors' },
  { title: 'Working hours', icon: 'clock' },
  { title: 'Payouts', icon: 'card' },
  { title: 'Public page', icon: 'globe' },
  { title: 'Help & support', icon: 'help' },
]

export default function ProProfileScreen() {
  const {
    identity,
    saveIdentity,
    logout,
    switchRole,
    go,
    showToast,
    appts,
    pro,
    clients,
  } = useStore()
  const [editOpen, setEditOpen] = useState(false)
  const [draft, setDraft] = useState<Identity>(identity)
  const [pricing, setPricing] = useState(false)
  const [help, setHelp] = useState(false)

  const weekEarnings = appts
    .filter((appt) => !appt.kind && appt.status === 'Done')
    .reduce((sum, appt) => sum + appt.price, 0)

  const clientCount = new Set(
    [
      ...clients.map((client) => client.name),
      ...appts.filter((appt) => !appt.kind).map((appt) => appt.client),
    ].filter(Boolean),
  ).size
  const occupancyRate = occupancy(
    appts.filter((appt) => appt.status !== 'Cancelled'),
    weeklyCapacity,
  )

  const avatarUri = draft.avatar || identity.avatar || pro?.avatar_url || photos.portrait

  const pickAvatar = async () => {
    try {
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync()
        if (!permission.granted) {
          showToast('Photo access is needed to change your avatar')
          return
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.6,
        base64: true,
      })
      if (result.canceled || !result.assets?.[0]) return
      const asset = result.assets[0]
      const uri = asset.base64
        ? `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`
        : asset.uri
      setDraft((prev) => ({ ...prev, avatar: uri }))
      saveIdentity({ ...identity, avatar: uri })
      showToast('Avatar updated')
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not change photo')
    }
  }

  const openEdit = () => {
    setDraft(identity)
    setEditOpen(true)
  }

  return (
    <Screen current="proProfile" nav="pro" title="Pro profile" contentStyle={{ paddingHorizontal: 18 }}>
      <View style={styles.identityCard}>
        <View style={styles.photoWrap}>
          <Image source={{ uri: avatarUri }} style={styles.photo} />
          <Pressable style={styles.photoPlus} onPress={pickAvatar}>
            <Icon name="camera" size={11} color={colors.white} />
          </Pressable>
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {identity.name}
            </Text>
            <View style={styles.verified}>
              <Text style={styles.verifiedText}>✓</Text>
            </View>
          </View>
          <Text style={styles.shop} numberOfLines={1}>
            {identity.shop}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {[
              identity.location,
              pro ? `${pro.rating.toFixed(1)} ★` : null,
              pro ? `${pro.review_count} reviews` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
        <Button label="Edit" variant="soft" small onPress={openEdit} />
      </View>

      <View style={styles.group}>
        <Text style={styles.groupLabel}>MY BUSINESS</Text>
        <Pressable onPress={() => go('clients')} style={styles.row}>
          <View style={styles.rowIcon}>
            <Icon name="users" size={18} color={colors.violet} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Clients</Text>
            <Text style={styles.rowText}>History, private notes and campaigns</Text>
          </View>
          <Icon name="chevron" size={15} color={colors.navInactive} />
        </Pressable>
        <Pressable onPress={() => go('finances')} style={[styles.row, styles.rowBorder]}>
          <View style={styles.rowIcon}>
            <Icon name="chart" size={18} color={colors.violet} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Earnings & payouts</Text>
            <Text style={styles.rowText}>Revenue, expenses and CSV export</Text>
          </View>
          <Icon name="chevron" size={15} color={colors.navInactive} />
        </Pressable>
      </View>

      <View style={styles.statStrip}>
        {[
          [String(clientCount), 'clients'],
          [`${weekEarnings} DT`, 'this week'],
          [`${occupancyRate}%`, 'occupancy'],
        ].map(([value, label], index) => (
          <View key={label} style={[styles.stat, index === 2 && { borderRightWidth: 0 }]}>
            <Text style={styles.statValue}>{value}</Text>
            <Text style={styles.statLabel}>{label}</Text>
          </View>
        ))}
      </View>

      <View style={styles.group}>
        <Text style={styles.groupLabel}>BUSINESS SETTINGS</Text>
        {SETTINGS.map((row, index) => (
          <Pressable
            key={row.title}
            onPress={() => {
              if (row.title === 'Shop info & photos') openEdit()
              else if (row.title === 'Services & prices') setPricing(true)
              else if (row.title === 'Working hours') go('availability')
              else if (row.title === 'Payouts') go('finances')
              else if (row.title === 'Public page') go('pro')
              else if (row.title === 'Help & support') setHelp(true)
            }}
            style={[styles.row, index > 0 && styles.rowBorder]}
          >
            <View style={styles.rowIcon}>
              <Icon name={row.icon} size={18} color={colors.violet} />
            </View>
            <Text style={[styles.rowTitle, { flex: 1 }]}>{row.title}</Text>
            <Icon name="chevron" size={15} color={colors.navInactive} />
          </Pressable>
        ))}
      </View>

      <Button
        label="Switch to Client app"
        variant="soft"
        icon="user"
        wide
        style={{ marginTop: 14 }}
        onPress={() => switchRole('client')}
      />
      <Pressable onPress={() => logout()} style={{ paddingVertical: 18, alignItems: 'center' }}>
        <Text style={styles.logout}>Log out</Text>
      </Pressable>

      <Sheet visible={editOpen} onClose={() => setEditOpen(false)} maxHeight="88%">
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <Text style={styles.sheetTitle}>Edit profile</Text>
          <Text style={styles.sheetSub}>This is what clients see on your public page.</Text>
          <View style={{ alignItems: 'center', marginBottom: 14 }}>
            <Pressable onPress={pickAvatar} style={styles.editAvatarWrap}>
              <Image source={{ uri: avatarUri }} style={styles.editAvatar} />
              <View style={styles.editAvatarPill}>
                <Icon name="camera" size={11} color={colors.white} />
                <Text style={styles.editAvatarText}>Change photo</Text>
              </View>
            </Pressable>
          </View>
          <View style={{ gap: 10 }}>
            {(
              [
                ['name', 'FULL NAME'],
                ['shop', 'SHOP NAME'],
                ['phone', 'PHONE'],
                ['location', 'LOCATION'],
                ['bio', 'BIO'],
              ] as const
            ).map(([key, label]) => (
              <Field
                key={key}
                label={label}
                value={draft[key]}
                onChangeText={(value) => setDraft((prev) => ({ ...prev, [key]: value }))}
                multiline={key === 'bio'}
              />
            ))}
          </View>
          <View style={styles.sheetActions}>
            <Button label="Cancel" variant="soft" small style={{ flex: 1 }} onPress={() => setEditOpen(false)} />
            <Button
              label="Save changes"
              small
              style={{ flex: 1 }}
              onPress={() => {
                saveIdentity(draft)
                setEditOpen(false)
                showToast('Profile updated successfully')
              }}
            />
          </View>
        </ScrollView>
      </Sheet>

      <Sheet visible={help} onClose={() => setHelp(false)} maxHeight="50%">
        <Text style={styles.sheetTitle}>Help & support</Text>
        <Text style={styles.sheetSub}>
          Email hello@ravoo.app and we&apos;ll get back to you within a few hours.
        </Text>
        <Text style={styles.helpLine}>FAQ · Getting paid</Text>
        <Text style={styles.helpLine}>FAQ · Managing your agenda</Text>
        <Text style={styles.helpLine}>FAQ · Portfolio & visibility</Text>
        <Button label="Close" variant="soft" wide style={{ marginTop: 16 }} onPress={() => setHelp(false)} />
      </Sheet>

      <ServicePricingSheet visible={pricing} onClose={() => setPricing(false)} />
    </Screen>
  )
}

const styles = StyleSheet.create({
  identityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: 14,
    ...softShadow,
  },
  photoWrap: { position: 'relative' },
  photo: { width: 58, height: 58, borderRadius: 18 },
  photoPlus: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.violet,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.white,
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  name: { fontFamily: fonts.extrabold, fontSize: 15, color: colors.ink, flexShrink: 1 },
  verified: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.violet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedText: { fontFamily: fonts.bold, fontSize: 8, color: colors.white },
  shop: { fontFamily: fonts.bold, fontSize: 10, color: colors.ink, marginTop: 4 },
  meta: { fontFamily: fonts.regular, fontSize: 8, color: colors.muted, marginTop: 3 },
  group: { backgroundColor: colors.white, borderRadius: radius.lg, marginTop: 14, overflow: 'hidden' },
  groupLabel: {
    fontFamily: fonts.extrabold,
    fontSize: 8,
    letterSpacing: 0.7,
    color: colors.muted,
    paddingHorizontal: 14,
    paddingTop: 13,
    paddingBottom: 5,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 13 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.line },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.violetSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { fontFamily: fonts.bold, fontSize: 10, color: colors.ink },
  rowText: { fontFamily: fonts.regular, fontSize: 8, color: colors.muted, marginTop: 3 },
  statStrip: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    paddingVertical: 14,
    marginTop: 14,
  },
  stat: { flex: 1, alignItems: 'center', borderRightWidth: 1, borderRightColor: colors.line },
  statValue: { fontFamily: fonts.extrabold, fontSize: 13, color: colors.ink },
  statLabel: { fontFamily: fonts.regular, fontSize: 8, color: colors.muted, marginTop: 3 },
  logout: { fontFamily: fonts.bold, fontSize: 12, color: colors.coral },
  sheetTitle: { fontFamily: fonts.extrabold, fontSize: 21, color: colors.ink },
  sheetSub: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 16, color: colors.muted, marginTop: 6, marginBottom: 16 },
  sheetActions: { flexDirection: 'row', gap: 9, marginTop: 18 },
  helpLine: {
    fontFamily: fonts.medium,
    fontSize: 10,
    color: colors.ink,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  editAvatarWrap: { position: 'relative', alignItems: 'center' },
  editAvatar: { width: 72, height: 72, borderRadius: 24, borderWidth: 2, borderColor: colors.line },
  editAvatarPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.violet,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    marginTop: -10,
  },
  editAvatarText: { fontFamily: fonts.bold, fontSize: 8, color: colors.white },
})
