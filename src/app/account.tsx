import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'

import { Screen } from '../components/layout'
import { ClientSettingsSheet } from '../components/sheets'
import { Button, Icon, type IconName } from '../components/ui'
import { photos } from '../lib/demo'
import { useStore } from '../lib/store'
import { colors, fonts, radius, softShadow } from '../lib/theme'

type Row = {
  icon: IconName
  title: string
  text: string
  tab: string
}

export default function AccountScreen() {
  const {
    role,
    go,
    logout,
    authenticated,
    openLogin,
    hasPro,
    switchRole,
    currentUser,
    clientData,
  } = useStore()
  const router = useRouter()
  const [section, setSection] = useState<string | null>(null)

  const client = role === 'client'

  const rows: Row[] = [
    {
      icon: 'home',
      title: 'Saved addresses',
      text: clientData.addresses.length
        ? `${clientData.addresses.length} saved · ${clientData.addresses
            .map((item) => item.label)
            .join(', ')}`
        : 'Add a home or work address',
      tab: 'Places',
    },
    {
      icon: 'card',
      title: 'Payment',
      text: 'Pay at the salon after your visit',
      tab: 'Payment',
    },
    {
      icon: 'car',
      title: 'My Garage',
      text: clientData.garage.length
        ? clientData.garage
            .map((vehicle) => `${vehicle.brand} ${vehicle.model}`)
            .join(' · ')
        : 'Save your car for faster service',
      tab: 'Garage',
    },
    {
      icon: 'bell',
      title: 'Notifications',
      text: `${Object.values(clientData.notifications).filter(Boolean).length} notification types enabled`,
      tab: 'Preferences',
    },
    {
      icon: 'grid',
      title: 'Language',
      text: clientData.language,
      tab: 'Preferences',
    },
    {
      icon: 'help',
      title: 'Help & support',
      text: 'FAQs and contact us',
      tab: 'Profile',
    },
  ]

  const displayName = currentUser?.fullName || clientData.name || 'Guest'
  const displayMeta = currentUser?.email || clientData.phone || 'Finish your profile'

  return (
    <Screen current="account" nav="client" title="Profile" contentStyle={{ paddingHorizontal: 18 }}>
      <View style={styles.hero}>
        <Image
          source={{ uri: client ? photos.nails : photos.portrait }}
          style={styles.heroImage}
        />
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{displayName}</Text>
          <Text style={styles.meta}>{displayMeta}</Text>
          {authenticated ? (
            <View style={styles.connected}>
              <View style={styles.connectedDot} />
              <Text style={styles.connectedText}>Signed in</Text>
            </View>
          ) : null}
        </View>
        <Button
          label="Edit"
          variant="soft"
          small
          onPress={() => setSection('Profile')}
        />
      </View>

      {client ? (
        <View style={styles.joinPro}>
          <Text style={styles.joinEyebrow}>RAVOO FOR BUSINESS</Text>
          <Text style={styles.joinTitle}>Are you a professional?</Text>
          <Text style={styles.joinText}>
            Join Ravoo and get your own booking page.
          </Text>
          <Button
            label={hasPro ? 'Switch to Pro app' : 'Create my pro profile'}
            icon="arrow"
            style={{ marginTop: 12 }}
            onPress={() =>
              hasPro
                ? switchRole('pro')
                : authenticated
                  ? go('proOnboarding')
                  : openLogin('proOnboarding')
            }
          />
        </View>
      ) : null}

      <View style={styles.group}>
        <Text style={styles.groupLabel}>ACCOUNT & PREFERENCES</Text>
        {rows.map((row, index) => (
          <Pressable
            key={row.title}
            onPress={() =>
              row.title === 'Help & support'
                ? setSection('Help')
                : setSection(row.tab)
            }
            style={({ pressed }) => [
              styles.row,
              index > 0 && styles.rowBorder,
              pressed && { opacity: 0.7 },
            ]}
          >
            <View style={styles.rowIcon}>
              <Icon name={row.icon} size={19} color={colors.violet} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{row.title}</Text>
              <Text style={styles.rowText} numberOfLines={1}>
                {row.text}
              </Text>
            </View>
            <Icon name="chevron" size={15} color={colors.navInactive} />
          </Pressable>
        ))}
      </View>

      {!client ? (
        <Button
          label="Back to dashboard"
          variant="soft"
          wide
          style={{ marginTop: 14 }}
          onPress={() => go('dashboard')}
        />
      ) : null}

      <Pressable
        onPress={() => (authenticated ? logout() : openLogin())}
        style={({ pressed }) => [styles.logout, pressed && { opacity: 0.7 }]}
      >
        <Text style={styles.logoutText}>
          {authenticated ? 'Log out' : 'Log in'}
        </Text>
      </Pressable>
      <Text style={styles.version}>Ravoo demo · Version 1.0</Text>

      <ClientSettingsSheet
        visible={section !== null && section !== 'Help'}
        initialTab={section ?? 'Profile'}
        onClose={() => setSection(null)}
      />
      {section === 'Help' ? (
        <View style={styles.help}>
          <Text style={styles.helpTitle}>Need a hand?</Text>
          <Text style={styles.helpText}>
            Reach us at hello@ravoo.app. We usually reply within a few hours.
          </Text>
          <Button
            label="Close"
            variant="soft"
            small
            style={{ marginTop: 12, alignSelf: 'flex-start' }}
            onPress={() => setSection(null)}
          />
        </View>
      ) : null}

      <Pressable onPress={() => router.replace('/home')} style={{ paddingTop: 14 }} />
    </Screen>
  )
}

const styles = StyleSheet.create({
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: 14,
    ...softShadow,
  },
  heroImage: { width: 62, height: 62, borderRadius: 18 },
  name: { fontFamily: fonts.extrabold, fontSize: 16, color: colors.ink },
  meta: { fontFamily: fonts.regular, fontSize: 10, color: colors.muted, marginTop: 4 },
  connected: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 5 },
  connectedDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#1D8A5D' },
  connectedText: { fontFamily: fonts.bold, fontSize: 8, color: '#1D8A5D' },
  joinPro: {
    backgroundColor: '#241E33',
    borderRadius: radius.xl,
    padding: 18,
    marginTop: 14,
  },
  joinEyebrow: {
    fontFamily: fonts.extrabold,
    fontSize: 9,
    letterSpacing: 1.2,
    color: '#CBBFFF',
  },
  joinTitle: { fontFamily: fonts.extrabold, fontSize: 16, color: colors.white, marginTop: 8 },
  joinText: { fontFamily: fonts.regular, fontSize: 10, color: '#C9C3D8', marginTop: 5 },
  group: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    marginTop: 16,
    overflow: 'hidden',
  },
  groupLabel: {
    fontFamily: fonts.extrabold,
    fontSize: 8,
    letterSpacing: 0.7,
    color: colors.muted,
    paddingHorizontal: 15,
    paddingTop: 14,
    paddingBottom: 6,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.line },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.violetSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { fontFamily: fonts.bold, fontSize: 11, color: colors.ink },
  rowText: { fontFamily: fonts.regular, fontSize: 9, color: colors.muted, marginTop: 3 },
  logout: { alignItems: 'center', paddingVertical: 20 },
  logoutText: { fontFamily: fonts.bold, fontSize: 12, color: colors.coral },
  version: {
    fontFamily: fonts.regular,
    fontSize: 9,
    color: colors.muted,
    textAlign: 'center',
    paddingBottom: 10,
  },
  help: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: 16,
    marginTop: 14,
  },
  helpTitle: { fontFamily: fonts.bold, fontSize: 13, color: colors.ink },
  helpText: { fontFamily: fonts.regular, fontSize: 10, color: colors.muted, marginTop: 6, lineHeight: 16 },
})
