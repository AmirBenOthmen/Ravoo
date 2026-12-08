import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native'

import { Screen } from '../../components/layout'
import { MessageSheet, ReviewSheet } from '../../components/sheets'
import { Button, Icon, Stars } from '../../components/ui'
import { fetchPortfolio, fetchProProfile, fetchReviews, fetchServices } from '../../lib/api'
import { photos } from '../../lib/demo'
import { useStore } from '../../lib/store'
import { colors, fonts, radius, softShadow } from '../../lib/theme'
import type { PortfolioItem, Pro, Review, Service } from '../../lib/types'

const TABS = ['Portfolio', 'Services', 'Reviews', 'About']

export default function ProProfileScreen() {
  const { slug } = useLocalSearchParams<{ slug?: string }>()
  const { go, showToast, favorites, toggleFavorite, pro: myPro } = useStore()
  const router = useRouter()
  const [tab, setTab] = useState('Portfolio')
  const [locationOpen, setLocationOpen] = useState(false)
  const [messageOpen, setMessageOpen] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [pro, setPro] = useState<Pro | null>(null)
  const [services, setServices] = useState<Service[]>([])
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([])
  const [reviews, setReviews] = useState<Review[]>([])

  useEffect(() => {
    let active = true

    ;(async () => {
      const found = slug ? await fetchProProfile(slug) : null
      if (!active) return
      setPro(found)
      setLoading(false)
      if (!found) return
      const [nextServices, nextPortfolio, nextReviews] = await Promise.all([
        fetchServices(found.id),
        fetchPortfolio(found.id),
        fetchReviews(found.id),
      ])
      if (!active) return
      setServices(nextServices)
      setPortfolio(nextPortfolio)
      setReviews(nextReviews)
    })()

    return () => {
      active = false
    }
  }, [slug])

  const minPrice = services.length ? Math.min(...services.map((item) => item.price)) : 0
  const isFavorite = pro ? favorites.has(pro.id) : false
  const isOwnPage = Boolean(pro && myPro?.id === pro.id)
  const rating = pro?.rating ?? 0
  const reviewCount = pro?.review_count ?? reviews.length
  const cover = pro?.cover_url || photos.hero
  const avatar = pro?.avatar_url || photos.portrait
  const average = useMemo(() => {
    if (reviews.length === 0) return rating
    return reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length
  }, [rating, reviews])

  if (!pro && loading) {
    return (
      <Screen nav={false} topBar={false} bottomInset={20}>
        <View style={styles.emptyPage}>
          <Text style={styles.emptyText}>Loading…</Text>
        </View>
      </Screen>
    )
  }

  if (!pro) {
    return (
      <Screen nav={false} topBar={false} bottomInset={20}>
        <View style={styles.emptyPage}>
          <Text style={styles.emptyTitle}>Professional not found</Text>
          <Text style={styles.emptyText}>This profile is unavailable right now.</Text>
          <Button
            label="Back to search"
            style={{ marginTop: 16, minWidth: 180 }}
            onPress={() => go('search')}
          />
        </View>
      </Screen>
    )
  }

  return (
    <Screen
      nav={false}
      topBar={false}
      bottomInset={20}
      footer={
        <View style={styles.footer}>
          <View>
            <Text style={styles.footerLabel}>From</Text>
            <Text style={styles.footerPrice}>{minPrice} DT</Text>
          </View>
          {isOwnPage ? (
            <Button
              label="Manage my page"
              icon="arrow"
              style={{ minWidth: 200 }}
              onPress={() => go('proProfile')}
            />
          ) : (
            <Button
              label={pro.is_paused ? 'Bookings paused' : 'Book now'}
              icon="arrow"
              disabled={pro.is_paused}
              style={{ minWidth: 200 }}
              onPress={() => router.push(`/book/${pro.slug}`)}
            />
          )}
        </View>
      }
    >
      <View style={styles.cover}>
        <Image source={{ uri: cover }} style={styles.coverImage} />
        <Pressable
          style={[styles.floating, { left: 18 }]}
          onPress={() => (router.canGoBack() ? router.back() : go('home'))}
        >
          <Icon name="back" size={22} />
        </Pressable>
        <Pressable
          style={[styles.floating, { right: 18 }]}
          onPress={() => toggleFavorite(pro.id, pro.business_name)}
        >
          <Icon name="heart" size={22} color={isFavorite ? colors.coral : colors.ink} />
        </Pressable>
      </View>

      <View style={styles.content}>
        <View style={styles.identity}>
          <Image source={{ uri: avatar }} style={styles.avatar} />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={styles.name}>{pro.owner_name || pro.business_name}</Text>
              <View style={styles.verified}>
                <Text style={styles.verifiedText}>✓</Text>
              </View>
            </View>
            <Text style={styles.handle}>
              @{pro.slug} · {pro.profession}
            </Text>
          </View>
          <Button
            label={isFavorite ? 'Saved ✓' : 'Save'}
            variant={isFavorite ? 'primary' : 'soft'}
            small
            onPress={() => toggleFavorite(pro.id, pro.business_name)}
          />
        </View>

        <View style={styles.contactBar}>
          <Button
            label="Message"
            variant="soft"
            icon="chat"
            small
            style={{ flex: 1 }}
            onPress={() => setMessageOpen(true)}
          />
          <Button
            label="Call"
            variant="ghost"
            icon="phone"
            small
            style={{ flex: 1 }}
            onPress={() => {
              const phone = (pro.phone || '').replace(/[^0-9+]/g, '')
              if (!phone) {
                showToast('No phone number on file')
                return
              }
              Linking.openURL(`tel:${phone}`).catch(() => showToast(pro.phone || ''))
            }}
          />
        </View>

        <View style={styles.stats}>
          {[
            [rating.toFixed(1), `${reviewCount} reviews`],
            [pro.city, 'location'],
            [minPrice ? `${minPrice} DT` : '—', 'starting price'],
          ].map(([value, label], index) => (
            <View key={label} style={[styles.stat, index === 2 && { borderRightWidth: 0 }]}>
              <Text style={styles.statValue}>{value}</Text>
              <Text style={styles.statLabel}>{label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.quick}>
          {[
            ['Status', pro.is_paused ? 'Paused' : 'Taking bookings', !pro.is_paused],
            ['Profession', pro.profession, false],
            ['From', `${minPrice} DT`, false],
          ].map(([label, value, dot], index) => (
            <View key={String(label)} style={[styles.quickItem, index > 0 && { paddingLeft: 12 }]}>
              {dot ? <View style={styles.dot} /> : null}
              <Text style={styles.quickLabel}>{label}</Text>
              <Text style={styles.quickValue}>{value}</Text>
            </View>
          ))}
        </View>

        <View style={styles.location}>
          <View style={styles.miniMap}>
            <View style={styles.miniMapPin}>
              <Text style={styles.miniMapPinText}>
                {(pro.owner_name || pro.business_name || 'R').charAt(0)}
              </Text>
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.locationLabel}>LOCATION</Text>
            <Text style={styles.locationValue}>{pro.address || pro.city}</Text>
            <Text style={styles.locationMeta}>{pro.city}</Text>
          </View>
          <Pressable onPress={() => setLocationOpen(!locationOpen)}>
            <Text style={styles.locationAction}>{locationOpen ? 'Close' : 'View map'}</Text>
          </Pressable>
        </View>
        {locationOpen ? (
          <Button
            label="Get directions"
            variant="soft"
            style={{ marginTop: 8 }}
            onPress={() => {
              const query = encodeURIComponent(`${pro.address || pro.business_name}, ${pro.city}`)
              void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`)
            }}
          />
        ) : null}

        <View style={styles.tabs}>
          {TABS.map((item) => (
            <Pressable key={item} onPress={() => setTab(item)} style={styles.tab}>
              <Text style={[styles.tabText, tab === item && styles.tabTextActive]}>{item}</Text>
              {tab === item ? <View style={styles.tabLine} /> : null}
            </Pressable>
          ))}
        </View>

        {tab === 'Portfolio' ? (
          portfolio.length === 0 ? (
            <View style={styles.panel}>
              <Text style={styles.aboutText}>No portfolio photos yet.</Text>
            </View>
          ) : (
            <View style={styles.grid}>
              {portfolio.map((item, index) => (
                <Pressable
                  key={String(item.id)}
                  style={[styles.gridItem, { height: index === 0 ? 246 : 120 }]}
                  onPress={() => {
                    const target = item.service ? `?service=${encodeURIComponent(item.service)}` : ''
                    router.push(`/book/${pro.slug}${target}`)
                  }}
                >
                  <Image source={{ uri: item.image }} style={styles.gridImage} />
                  {index === 0 ? (
                    <View style={styles.gridLabel}>
                      <Text style={styles.gridLabelText}>
                        {item.caption || 'Book this style'}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              ))}
            </View>
          )
        ) : null}

        {tab === 'Services' ? (
          <View style={{ gap: 8, marginTop: 12 }}>
            {services.length === 0 ? (
              <View style={styles.panel}>
                <Text style={styles.aboutText}>No services published yet.</Text>
              </View>
            ) : (
              services.map((service) => (
                <View key={String(service.id || service.name)} style={styles.service}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.serviceName}>{service.name}</Text>
                    <Text style={styles.serviceDuration}>{service.duration}</Text>
                  </View>
                  <Text style={styles.servicePrice}>{service.price} DT</Text>
                  <Button
                    label="Add"
                    variant="soft"
                    small
                    onPress={() => {
                      router.push(`/book/${pro.slug}?service=${encodeURIComponent(service.name)}`)
                    }}
                  />
                </View>
              ))
            )}
          </View>
        ) : null}

        {tab === 'Reviews' ? (
          <View style={styles.panel}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View>
                <Text style={styles.bigScore}>{average.toFixed(1)}</Text>
                <Stars score={average.toFixed(1)} />
              </View>
              {isOwnPage ? null : (
                <Button
                  label="Write a review"
                  variant="soft"
                  small
                  onPress={() => setReviewOpen(true)}
                />
              )}
            </View>
            <Text style={styles.reviewTitle}>
              {reviews.length > 0 ? `Based on ${reviews.length} reviews` : 'No reviews yet'}
            </Text>
            {reviews.map((review) => (
              <View key={review.id} style={{ marginTop: 14 }}>
                <Stars score={String(review.rating)} />
                <Text style={styles.quote}>{review.comment}</Text>
                <Text style={styles.quoteAuthor}>— {review.client_name}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {tab === 'About' ? (
          <View style={styles.panel}>
            <Text style={styles.aboutTitle}>{pro.bio || pro.business_name}</Text>
            <Text style={styles.aboutText}>
              {pro.address || pro.city}
            </Text>
            <Text style={styles.aboutText}>{pro.profession}</Text>
            <View style={styles.aboutMap}>
              <Text style={styles.aboutMapText}>{pro.city || 'Tunis'}</Text>
              <Text style={styles.aboutMapMeta}>{rating.toFixed(1)} ★</Text>
            </View>
          </View>
        ) : null}
      </View>

      <MessageSheet
        visible={messageOpen}
        onClose={() => setMessageOpen(false)}
        recipientName={pro.owner_name || pro.business_name}
        recipientPhone={pro.phone || undefined}
        recipientAvatar={avatar}
        thread={{ proId: pro.id }}
        isPro={false}
      />

      <ReviewSheet
        visible={reviewOpen}
        onClose={() => setReviewOpen(false)}
        proId={pro.id}
        proName={pro.owner_name || pro.business_name}
        proAvatar={avatar}
        onSubmitted={(newReview: Review) => {
          setReviews((prev) => [newReview, ...prev])
        }}
      />
    </Screen>
  )
}

const styles = StyleSheet.create({
  emptyPage: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyTitle: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.ink },
  emptyText: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted, marginTop: 6 },
  cover: { height: 265 },
  coverImage: { width: '100%', height: '100%' },
  floating: {
    position: 'absolute',
    top: 22,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    ...softShadow,
  },
  content: {
    marginTop: -22,
    paddingHorizontal: 18,
    paddingTop: 0,
    paddingBottom: 20,
    backgroundColor: colors.canvas,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 18 },
  contactBar: { flexDirection: 'row', gap: 8, marginTop: 12 },
  avatar: {
    width: 62,
    height: 62,
    borderRadius: 19,
    borderWidth: 3,
    borderColor: colors.white,
    marginTop: -34,
  },
  name: { fontFamily: fonts.extrabold, fontSize: 17, color: colors.ink },
  verified: {
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: colors.violet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedText: { fontFamily: fonts.bold, fontSize: 9, color: colors.white },
  handle: { fontFamily: fonts.regular, fontSize: 10, color: colors.muted, marginTop: 3 },
  stats: { flexDirection: 'row', paddingVertical: 20 },
  stat: { flex: 1, alignItems: 'center', borderRightWidth: 1, borderRightColor: colors.line },
  statValue: { fontFamily: fonts.extrabold, fontSize: 15, color: colors.ink },
  statLabel: { fontFamily: fonts.regular, fontSize: 9, color: colors.muted, marginTop: 3 },
  quick: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderRadius: 17,
    padding: 14,
    ...softShadow,
  },
  quickItem: { flex: 1, position: 'relative' },
  dot: { position: 'absolute', left: 0, top: 3, width: 6, height: 6, borderRadius: 3, backgroundColor: '#35C476' },
  quickLabel: { fontFamily: fonts.regular, fontSize: 9, color: colors.muted, marginLeft: 10 },
  quickValue: { fontFamily: fonts.bold, fontSize: 10, color: colors.ink, marginTop: 3, marginLeft: 10 },
  location: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 12,
    marginTop: 10,
  },
  miniMap: { width: 58, height: 58, borderRadius: 12, backgroundColor: '#DFE8DF', alignItems: 'center', justifyContent: 'center' },
  miniMapPin: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.violet, alignItems: 'center', justifyContent: 'center' },
  miniMapPinText: { fontFamily: fonts.extrabold, fontSize: 11, color: colors.white },
  locationLabel: { fontFamily: fonts.extrabold, fontSize: 7, letterSpacing: 1, color: colors.violet },
  locationValue: { fontFamily: fonts.bold, fontSize: 10, color: colors.ink, marginTop: 3 },
  locationMeta: { fontFamily: fonts.regular, fontSize: 8, color: colors.muted, marginTop: 2 },
  locationAction: { fontFamily: fonts.bold, fontSize: 9, color: colors.violet },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.line, marginTop: 20 },
  tab: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontFamily: fonts.bold, fontSize: 11, color: colors.muted },
  tabTextActive: { color: colors.ink },
  tabLine: { position: 'absolute', bottom: -1, height: 2, width: '60%', backgroundColor: colors.violet, borderRadius: 2 },
  albums: { flexDirection: 'row', gap: 8, marginTop: 22, flexWrap: 'wrap' },
  album: { backgroundColor: colors.white, paddingHorizontal: 15, paddingVertical: 10, borderRadius: radius.pill },
  albumActive: { backgroundColor: colors.ink },
  albumText: { fontFamily: fonts.bold, fontSize: 11, color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  gridItem: { width: '48.5%', borderRadius: 12, overflow: 'hidden', flexGrow: 1 },
  gridImage: { width: '100%', height: '100%' },
  gridLabel: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 8,
    backgroundColor: colors.white,
    borderRadius: 9,
    padding: 8,
  },
  gridLabelText: { fontFamily: fonts.extrabold, fontSize: 9, color: colors.ink },
  service: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.white,
    borderRadius: 14,
    padding: 13,
  },
  serviceName: { fontFamily: fonts.bold, fontSize: 12, color: colors.ink },
  serviceDuration: { fontFamily: fonts.regular, fontSize: 10, color: colors.muted, marginTop: 4 },
  servicePrice: { fontFamily: fonts.bold, fontSize: 12, color: colors.ink },
  panel: { backgroundColor: colors.white, borderRadius: 18, padding: 18, marginTop: 14 },
  bigScore: { fontFamily: fonts.extrabold, fontSize: 40, color: colors.ink },
  reviewTitle: { fontFamily: fonts.bold, fontSize: 12, color: colors.ink, marginTop: 6 },
  reviewMeta: { fontFamily: fonts.regular, fontSize: 10, color: colors.muted, marginTop: 4 },
  quote: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 19, color: colors.ink, marginTop: 18 },
  quoteAuthor: { fontFamily: fonts.bold, fontSize: 11, color: colors.ink, marginTop: 8 },
  aboutTitle: { fontFamily: fonts.bold, fontSize: 13, color: colors.ink },
  aboutText: { fontFamily: fonts.regular, fontSize: 10, color: colors.muted, marginTop: 6 },
  aboutMap: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#DFE8DF',
    borderRadius: 12,
    padding: 14,
    marginTop: 14,
  },
  aboutMapText: { fontFamily: fonts.bold, fontSize: 10, color: '#4E7C72' },
  aboutMapMeta: { fontFamily: fonts.regular, fontSize: 9, color: '#4E7C72' },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  footerLabel: { fontFamily: fonts.regular, fontSize: 9, color: colors.muted },
  footerPrice: { fontFamily: fonts.extrabold, fontSize: 17, color: colors.ink },
})
