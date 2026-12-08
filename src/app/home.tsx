import { useRouter } from 'expo-router'
import { useState } from 'react'
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'

import { Screen } from '../components/layout'
import { Icon, Stars } from '../components/ui'
import { greeting } from '../lib/dates'
import { photos } from '../lib/demo'
import { useStore } from '../lib/store'
import { colors, fonts, radius, softShadow } from '../lib/theme'

const CATEGORIES = ['All', 'Barber', 'Onglerie', 'Mechanic', 'Spa']

export default function HomeScreen() {
  const { go, clientData, currentUser, pros, appts, role, favorites, toggleFavorite } = useStore()
  const router = useRouter()
  const [category, setCategory] = useState('All')
  const firstName = (clientData.name || currentUser?.fullName || 'there').split(' ')[0]

  const cards = pros
    .filter(
      (pro) =>
        !pro.is_paused &&
        (category === 'All' || pro.profession === category),
    )
    .map((pro) => ({
      id: pro.id,
      slug: pro.slug,
      name: pro.business_name || pro.owner_name || 'Pro',
      type: `${pro.profession} · ${pro.city}`,
      image: pro.cover_url || pro.avatar_url || photos.hero,
      slot: 'Available today',
      rating: pro.rating.toFixed(1),
      city: pro.city,
      reviews: pro.review_count,
    }))

  const stories = pros.slice(0, 4).map((pro) => ({
    id: pro.id,
    name: (pro.owner_name || pro.business_name).split(' ')[0],
    slug: pro.slug,
    image: pro.avatar_url || pro.cover_url || photos.portrait,
  }))

  // "Book again" = the client's most recent booking, if any.
  const lastBooking =
    role === 'client'
      ? appts.find((appt) => appt.kind !== 'block' && appt.status !== 'Cancelled')
      : undefined
  const signature = lastBooking
    ? { name: lastBooking.service, price: lastBooking.price, pro_id: lastBooking.pro_id }
    : undefined
  const signaturePro = signature ? pros.find((pro) => pro.id === signature.pro_id) : undefined
  const signatureProName =
    signaturePro?.owner_name || signaturePro?.business_name || 'your pro'
  const rebook = () =>
    signaturePro
      ? router.push(`/book/${signaturePro.slug}?service=${encodeURIComponent(signature?.name ?? '')}` as never)
      : go('search')

  return (
    <Screen current="home" nav="client" topBar={false} contentStyle={{ padding: 18, paddingTop: 24 }}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>{greeting()}</Text>
          <Text style={styles.greeting}>Ready for a refresh, {firstName}?</Text>
        </View>
        <Pressable style={styles.notification} onPress={() => go('appointments')}>
          <Icon name="bell" size={22} />
          <View style={styles.notificationDot} />
        </Pressable>
      </View>

      <Pressable style={styles.proBanner} onPress={() => go('proOnboarding')}>
        <View style={{ flex: 1 }}>
          <Text style={styles.proBannerTitle}>Showcase your work</Text>
          <Text style={styles.proBannerText}>
            Hairdresser, nail artist, mechanic? Get booked on Ravoo.
          </Text>
        </View>
        <Icon name="arrow" size={18} color={colors.white} />
      </Pressable>

      <Pressable style={styles.searchBox} onPress={() => go('search')}>
        <Icon name="search" size={20} color={colors.muted} />
        <Text style={styles.searchText}>Search a pro, salon or service</Text>
        <View style={styles.kbd}>
          <Text style={styles.kbdText}>⌘K</Text>
        </View>
      </Pressable>

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={styles.sectionTitle}>My Pros</Text>
            <Text style={styles.star}>★</Text>
          </View>
          <Pressable onPress={() => router.push('/search?scope=my-pros' as never)}>
            <Text style={styles.sectionAction}>See all</Text>
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 17 }}>
          {stories.map((story, index) => (
            <Pressable
              key={story.id}
              style={styles.story}
              onPress={() => router.push(`/pro/${story.slug}` as never)}
            >
              <View style={styles.storyRing}>
                <Image source={{ uri: story.image }} style={styles.storyImage} />
                {index < 3 ? <View style={styles.storyDot} /> : null}
              </View>
              <Text style={styles.storyName}>{story.name}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <Pressable
        style={styles.rebook}
        onPress={rebook}
      >
        <Image source={{ uri: photos.cut }} style={styles.rebookImage} />
        <View style={styles.rebookOverlay} />
        <View style={{ flex: 1, zIndex: 2 }}>
          <Text style={styles.rebookEyebrow}>{signature ? 'BOOK AGAIN' : 'YOUR NEXT VISIT'}</Text>
          <Text style={styles.rebookTitle}>
            {signature
              ? `${signature.name} with ${signatureProName.split(' ')[0]}`
              : 'Book your next visit'}
          </Text>
          <Text style={styles.rebookMeta}>
            {signature
              ? `${signature.price} DT · ${signaturePro?.city || ''}`
              : 'Pick a service and a time that suits you'}
          </Text>
        </View>
        <Pressable
          style={styles.rebookBtn}
          onPress={rebook}
        >
          <Text style={styles.rebookBtnText}>{signature ? 'Pick a time' : 'Explore'}</Text>
          <Icon name="arrow" size={15} color={colors.ink} />
        </Pressable>
      </Pressable>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, marginTop: 22 }}
      >
        {CATEGORIES.map((item) => (
          <Pressable
            key={item}
            onPress={() => setCategory(item)}
            style={[styles.chip, category === item && styles.chipActive]}
          >
            <Text style={[styles.chipText, category === item && { color: colors.white }]}>
              {item}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>Available today near you</Text>
          <Pressable onPress={() => router.push('/search?view=map' as never)}>
            <Text style={styles.sectionAction}>View map</Text>
          </Pressable>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 12, paddingRight: 18 }}
        >
          {cards.map((card) => (
            <Pressable
              key={card.id}
              style={styles.proCard}
              onPress={() => router.push(`/pro/${card.slug}` as never)}
            >
              <View style={styles.proImageWrap}>
                <Image source={{ uri: card.image }} style={styles.proImage} />
                <View style={styles.slot}>
                  <Text style={styles.slotText}>{card.slot}</Text>
                </View>
                <Pressable
                  style={styles.heart}
                  onPress={(e) => {
                    e.stopPropagation()
                    toggleFavorite(card.id, card.name)
                  }}
                >
                  <Icon
                    name="heart"
                    size={17}
                    color={favorites.has(card.id) ? colors.coral : colors.ink}
                  />
                </Pressable>
              </View>
              <View style={styles.proBody}>
                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={styles.proName}>{card.name}</Text>
                  <View style={styles.verified}>
                    <Text style={styles.verifiedText}>✓</Text>
                  </View>
                </View>
                <Stars score={card.rating} />
                <Text style={styles.proType}>{card.type}</Text>
                <View style={styles.proMeta}>
                  <Text style={styles.proMetaText}>{card.city}</Text>
                  <Text style={styles.proPrice}>{card.reviews} reviews</Text>
                </View>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  eyebrow: { fontFamily: fonts.extrabold, fontSize: 10, letterSpacing: 1.3, color: colors.violet },
  greeting: {
    fontFamily: fonts.extrabold,
    fontSize: 23,
    letterSpacing: -0.6,
    lineHeight: 29,
    color: colors.ink,
    marginTop: 5,
  },
  notification: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...softShadow,
  },
  notificationDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.coral,
    borderWidth: 2,
    borderColor: colors.white,
  },
  proBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#2A2140',
    borderRadius: 16,
    paddingHorizontal: 15,
    paddingVertical: 13,
    marginBottom: 14,
  },
  proBannerTitle: { fontFamily: fonts.bold, fontSize: 11, color: colors.white },
  proBannerText: { fontFamily: fonts.regular, fontSize: 8, color: '#C9C3D8', marginTop: 4 },
  searchBox: {
    height: 54,
    backgroundColor: colors.white,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 15,
    ...softShadow,
  },
  searchText: { flex: 1, fontFamily: fonts.medium, fontSize: 13, color: colors.muted },
  kbd: {
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 3,
  },
  kbdText: { fontFamily: fonts.semibold, fontSize: 9, color: colors.muted },
  section: { marginTop: 25 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  star: { color: '#FFBA30', marginLeft: 5, fontSize: 14 },
  sectionAction: { fontFamily: fonts.bold, fontSize: 12, color: colors.violet },
  story: { alignItems: 'center', gap: 6, minWidth: 60 },
  storyRing: {
    width: 60,
    height: 60,
    borderRadius: 30,
    padding: 2,
    backgroundColor: colors.violet,
  },
  storyImage: { width: '100%', height: '100%', borderRadius: 28, borderWidth: 2, borderColor: colors.white },
  storyDot: {
    position: 'absolute',
    right: 1,
    bottom: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#37C576',
    borderWidth: 2,
    borderColor: colors.white,
  },
  storyName: { fontFamily: fonts.semibold, fontSize: 11, color: colors.ink },
  rebook: {
    height: 188,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#241E33',
    padding: 20,
    marginTop: 25,
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  rebookImage: { position: 'absolute', right: 0, top: 0, width: '58%', height: '100%' },
  rebookOverlay: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    right: 0,
    backgroundColor: 'rgba(20,13,33,0.62)',
  },
  rebookEyebrow: { fontFamily: fonts.extrabold, fontSize: 9, letterSpacing: 1.2, color: '#CBBFFF' },
  rebookTitle: { fontFamily: fonts.extrabold, fontSize: 18, color: colors.white, marginTop: 7 },
  rebookMeta: { fontFamily: fonts.regular, fontSize: 11, color: '#D8D3E2', marginTop: 4 },
  rebookBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.white,
    borderRadius: 11,
    paddingHorizontal: 14,
    minHeight: 38,
    zIndex: 2,
  },
  rebookBtnText: { fontFamily: fonts.bold, fontSize: 11, color: colors.ink },
  chip: { backgroundColor: colors.white, paddingHorizontal: 15, paddingVertical: 10, borderRadius: radius.pill },
  chipActive: { backgroundColor: colors.ink },
  chipText: { fontFamily: fonts.bold, fontSize: 11, color: colors.ink },
  proCard: {
    width: 258,
    backgroundColor: colors.white,
    borderRadius: 18,
    overflow: 'hidden',
    ...softShadow,
  },
  proImageWrap: { height: 145 },
  proImage: { width: '100%', height: '100%' },
  slot: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    backgroundColor: colors.white,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  slotText: { fontFamily: fonts.extrabold, fontSize: 10, color: '#258456' },
  heart: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  proBody: { padding: 13 },
  proName: { fontFamily: fonts.bold, fontSize: 12, color: colors.ink },
  verified: {
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: colors.violet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedText: { fontFamily: fonts.bold, fontSize: 9, color: colors.white },
  proType: { fontFamily: fonts.regular, fontSize: 10, color: colors.muted, marginTop: 4 },
  proMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.line,
    marginTop: 8,
    paddingTop: 8,
  },
  proMetaText: { fontFamily: fonts.regular, fontSize: 10, color: colors.muted },
  proPrice: { fontFamily: fonts.bold, fontSize: 10, color: colors.ink },
})
