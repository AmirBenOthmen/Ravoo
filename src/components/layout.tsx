import { useRouter } from 'expo-router'
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { ReactNode } from 'react'

import { photos } from '../lib/demo'
import { TITLES } from '../lib/nav'
import { colors, fonts, radius, softShadow } from '../lib/theme'
import type { Role, Screen as ScreenName } from '../lib/types'
import { useStore } from '../lib/store'
import { Button, Icon, Toast, type IconName } from './ui'

const CLIENT_NAV: { icon: IconName; label: string; screen: ScreenName }[] = [
  { icon: 'home', label: 'Home', screen: 'home' },
  { icon: 'search', label: 'Search', screen: 'search' },
  { icon: 'heart', label: 'Inspire', screen: 'inspiration' },
  { icon: 'calendar', label: 'Bookings', screen: 'appointments' },
  { icon: 'user', label: 'Profile', screen: 'account' },
]

const PRO_NAV: { icon: IconName; label: string; screen: ScreenName }[] = [
  { icon: 'home', label: 'Dashboard', screen: 'dashboard' },
  { icon: 'calendar', label: 'Agenda', screen: 'agenda' },
  { icon: 'clock', label: 'Hours', screen: 'availability' },
  { icon: 'grid', label: 'Portfolio', screen: 'portfolio' },
  { icon: 'user', label: 'Profile', screen: 'proProfile' },
]

const PRO_SIDEBAR_NAV: { icon: IconName; label: string; screen: ScreenName }[] = [
  { icon: 'home', label: 'Dashboard', screen: 'dashboard' },
  { icon: 'calendar', label: 'Agenda', screen: 'agenda' },
  { icon: 'clock', label: 'Hours', screen: 'availability' },
  { icon: 'grid', label: 'Portfolio', screen: 'portfolio' },
  { icon: 'users', label: 'Clients', screen: 'clients' },
  { icon: 'chart', label: 'Finances', screen: 'finances' },
  { icon: 'user', label: 'Profile', screen: 'proProfile' },
]

export function Brand({ size = 'md' }: { size?: 'sm' | 'md' }) {
  return (
    <View style={styles.brand}>
      <View style={[styles.brandMark, size === 'sm' && { width: 27, height: 27, borderRadius: 9 }]}>
        <Text style={[styles.brandLetter, size === 'sm' && { fontSize: 16 }]}>r</Text>
      </View>
      <Text style={[styles.brandName, size === 'sm' && { fontSize: 17 }]}>Ravoo</Text>
    </View>
  )
}

export function TopBar({
  title,
  back,
  action,
  brand,
}: {
  title?: string
  back?: () => void
  action?: ReactNode
  brand?: boolean
}) {
  return (
    <View style={styles.topbar}>
      {back ? (
        <Pressable onPress={back} style={styles.backBtn} hitSlop={8}>
          <Icon name="back" size={22} />
        </Pressable>
      ) : brand ? (
        <Brand />
      ) : (
        <View style={{ width: 46 }} />
      )}
      {title ? <Text style={styles.topTitle}>{title}</Text> : <View style={{ flex: 1 }} />}
      <View style={styles.topAction}>{action ?? <View style={{ width: 46 }} />}</View>
    </View>
  )
}

function NavBar({
  items,
  current,
  onPress,
}: {
  items: typeof CLIENT_NAV
  current?: ScreenName
  onPress: (screen: ScreenName) => void
}) {
  return (
    <View style={styles.nav}>
      {items.map((item) => {
        const active = item.screen === current
        return (
          <Pressable
            key={item.screen}
            onPress={() => onPress(item.screen)}
            style={styles.navItem}
            accessibilityRole="button"
            accessibilityLabel={item.label}
          >
            <Icon
              name={item.icon}
              size={22}
              color={active ? colors.violet : colors.navInactive}
            />
            <Text
              style={[
                styles.navLabel,
                { color: active ? colors.violet : colors.navInactive },
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

function Sidebar({
  items,
  current,
  onPress,
  navRole,
}: {
  items: { icon: IconName; label: string; screen: ScreenName }[]
  current?: ScreenName
  onPress: (screen: ScreenName) => void
  navRole: Role
}) {
  const { role, hasPro, switchRole, currentUser, clientData, identity, pro, go } = useStore()

  const userName =
    role === 'pro'
      ? identity.name || pro?.owner_name || pro?.business_name || 'Professional'
      : currentUser?.fullName || clientData.name || 'Guest'

  const userAvatar =
    role === 'pro'
      ? (identity.avatar || pro?.avatar_url || photos.portrait)
      : photos.portrait

  return (
    <View style={styles.sidebar}>
      <View>
        <View style={styles.sidebarHeader}>
          <Brand />
        </View>

        <View style={styles.sidebarNav}>
          {items.map((item) => {
            const active = item.screen === current
            return (
              <Pressable
                key={item.screen}
                onPress={() => onPress(item.screen)}
                style={[styles.sidebarItem, active && styles.sidebarItemActive]}
                accessibilityRole="button"
                accessibilityLabel={item.label}
              >
                <Icon
                  name={item.icon}
                  size={20}
                  color={active ? colors.violet : colors.navInactive}
                />
                <Text
                  style={[
                    styles.sidebarLabel,
                    active && styles.sidebarLabelActive,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            )
          })}
        </View>

        <View style={styles.sidebarAction}>
          <Button
            label={navRole === 'pro' ? '+ New booking' : '+ Book now'}
            wide
            onPress={() => (navRole === 'pro' ? go('agenda') : go('search'))}
          />
        </View>
      </View>

      <Pressable
        style={styles.sidebarUser}
        onPress={() => {
          if (hasPro) {
            switchRole(role === 'pro' ? 'client' : 'pro')
          } else {
            go('account')
          }
        }}
      >
        <Image source={{ uri: userAvatar }} style={styles.sidebarAvatar} />
        <View style={{ flex: 1 }}>
          <Text style={styles.sidebarUserName} numberOfLines={1}>
            {userName}
          </Text>
          <Text style={styles.sidebarUserRole}>
            {role === 'pro' ? 'Professional' : 'Client'}
            {hasPro ? ' · Switch' : ''}
          </Text>
        </View>
        {hasPro ? (
          <Icon name="chevron" size={15} color={colors.navInactive} />
        ) : null}
      </Pressable>
    </View>
  )
}

export function ModeSwitch() {
  return null
}

export function Screen({
  children,
  current,
  nav,
  header,
  footer,
  contentStyle,
  topBar = true,
  onBack,
  title,
  topAction,
  brand,
  scroll = true,
  bottomInset = 100,
  style,
}: {
  children: ReactNode
  current?: ScreenName
  nav?: Role | false
  header?: ReactNode
  footer?: ReactNode
  contentStyle?: StyleProp<ViewStyle>
  topBar?: boolean
  onBack?: () => void
  title?: string
  topAction?: ReactNode
  brand?: boolean
  scroll?: boolean
  bottomInset?: number
  style?: StyleProp<ViewStyle>
}) {
  const { role, go, requestAuth, toast, ready, hasPro, authenticated, openLogin } = useStore()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const isWeb = Platform.OS === 'web'
  const isDesktop = isWeb && width >= 768
  const navRole = nav === undefined ? role : nav
  const activeNav = navRole ? (navRole === 'pro' ? PRO_NAV : CLIENT_NAV) : null
  const sidebarNav = navRole ? (navRole === 'pro' ? PRO_SIDEBAR_NAV : CLIENT_NAV) : null
  const goBack = onBack ?? (() => (router.canGoBack() ? router.back() : go('home')))

  const handleNavPress = (screen: ScreenName) => {
    if (screen === 'appointments' && navRole === 'client') {
      requestAuth(screen)
    } else {
      go(screen)
    }
  }

  // The pro workspace needs a signed-in user with a business profile.
  const gated = nav === 'pro' && ready && !hasPro
  if (gated) {
    children = (
      <View style={styles.gate}>
        <Text style={styles.gateTitle}>
          {authenticated ? 'Set up your business' : 'Sign in to your pro account'}
        </Text>
        <Text style={styles.gateText}>
          {authenticated
            ? 'Create your pro profile to manage your agenda, clients and earnings.'
            : 'Your agenda, clients and earnings are waiting for you.'}
        </Text>
        <Button
          label={authenticated ? 'Create my pro profile' : 'Sign in'}
          wide
          style={{ marginTop: 16 }}
          onPress={() =>
            authenticated ? router.push('/pro/setup' as never) : openLogin('dashboard')
          }
        />
        <Button
          label="Back to client app"
          variant="ghost"
          wide
          style={{ marginTop: 8 }}
          onPress={() => router.replace('/home' as never)}
        />
      </View>
    )
  }

  const mainContent = (
    <View style={styles.mainPane}>
      {header}
      {topBar ? (
        <TopBar
          title={title}
          back={onBack ? goBack : undefined}
          action={topAction}
          brand={!isDesktop && brand}
        />
      ) : null}
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: footer ? bottomInset + 70 : (isDesktop ? 40 : bottomInset) },
            contentStyle,
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.innerContent, isDesktop && styles.innerContentDesktop]}>
            {children}
          </View>
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, styles.innerContent, isDesktop && styles.innerContentDesktop, contentStyle]}>
          {children}
        </View>
      )}
      {footer ? (
        <View style={[styles.footer, isDesktop && styles.footerDesktop]}>
          {footer}
        </View>
      ) : null}
      {!isDesktop && activeNav ? (
        <NavBar
          items={activeNav}
          current={current}
          onPress={handleNavPress}
        />
      ) : null}
    </View>
  )

  return (
    <View style={[styles.root, isDesktop && styles.rootDesktop]}>
      {isDesktop && sidebarNav ? (
        <Sidebar
          items={sidebarNav}
          current={current}
          onPress={handleNavPress}
          navRole={navRole || 'client'}
        />
      ) : null}
      <View style={[styles.mainWrapper, { paddingTop: isWeb ? 0 : insets.top }, style]}>
        {mainContent}
      </View>
      <Toast message={toast} />
    </View>
  )
}

export function useScreenTitle(screen: ScreenName) {
  return TITLES[screen]
}

export const layoutStyles = StyleSheet.create({
  screenPadding: { paddingHorizontal: 18 },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: 16,
    ...softShadow,
  },
  section: { marginTop: 25 },
})

const styles = StyleSheet.create({
  gate: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: 22,
    marginTop: 30,
    alignItems: 'center',
    ...softShadow,
  },
  gateTitle: { fontFamily: fonts.extrabold, fontSize: 18, color: colors.ink, textAlign: 'center' },
  gateText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 8,
  },
  root: {
    flex: 1,
    backgroundColor: colors.canvas,
    width: '100%',
    height: '100%',
  },
  rootDesktop: {
    flexDirection: 'row',
  },
  mainWrapper: {
    flex: 1,
    height: '100%',
  },
  mainPane: {
    flex: 1,
    height: '100%',
    position: 'relative',
  },
  scrollContent: {
    flexGrow: 1,
  },
  innerContent: {
    width: '100%',
  },
  innerContentDesktop: {
    maxWidth: 960,
    width: '100%',
    alignSelf: 'center',
  },
  sidebar: {
    width: 250,
    backgroundColor: colors.white,
    borderRightWidth: 1,
    borderRightColor: colors.line,
    paddingVertical: 22,
    paddingHorizontal: 16,
    justifyContent: 'space-between',
    height: '100%',
  },
  sidebarHeader: {
    paddingHorizontal: 8,
    paddingBottom: 22,
  },
  sidebarNav: {
    gap: 4,
  },
  sidebarItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  sidebarItemActive: {
    backgroundColor: colors.violetSoft,
  },
  sidebarLabel: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.ink,
  },
  sidebarLabelActive: {
    fontFamily: fonts.bold,
    color: colors.violet,
  },
  sidebarAction: {
    paddingTop: 16,
  },
  sidebarUser: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  sidebarAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.line,
  },
  sidebarUserName: {
    fontFamily: fonts.bold,
    fontSize: 12,
    color: colors.ink,
  },
  sidebarUserRole: {
    fontFamily: fonts.regular,
    fontSize: 10,
    color: colors.muted,
    marginTop: 2,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandMark: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.violet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandLetter: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.white, fontStyle: 'italic' },
  brandName: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.ink },
  topbar: {
    minHeight: 62,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(246,246,250,0.95)',
    zIndex: 10,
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
  topAction: { minWidth: 46, alignItems: 'flex-end' },
  nav: {
    height: 82,
    paddingTop: 10,
    paddingBottom: 16,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    justifyContent: 'space-around',
    zIndex: 20,
  },
  navItem: { alignItems: 'center', justifyContent: 'center', gap: 3, minWidth: 54 },
  navLabel: { fontFamily: fonts.bold, fontSize: 9 },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    zIndex: 15,
  },
  footerDesktop: {
    left: 'auto',
    right: 'auto',
    alignSelf: 'center',
    width: '100%',
    maxWidth: 960,
    borderRadius: 16,
    marginBottom: 16,
    ...softShadow,
  },
})
