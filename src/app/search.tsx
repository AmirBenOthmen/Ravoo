import { useLocalSearchParams, useRouter } from 'expo-router'
import { useMemo, useState } from 'react'
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'

import { Screen } from '../components/layout'
import { Button, Chip, Icon, Sheet, Stars, Toggle } from '../components/ui'
import { photos } from '../lib/demo'
import { useStore } from '../lib/store'
import { colors, fonts, radius, shadow, softShadow } from '../lib/theme'

const CENTER = { lat: 36.8065, lng: 10.1815 }
const PINS = [
  { top: '22%', left: '20%' },
  { top: '38%', right: '16%' },
  { top: '56%', left: '42%' },
  { top: '18%', right: '26%' },
  { top: '46%', left: '14%' },
] as const

const distanceKm = (lat?: number | null, lng?: number | null) => {
  if (lat == null || lng == null) return null
  const toRad = (value: number) => (value * Math.PI) / 180
  const dLat = toRad(lat - CENTER.lat)
  const dLng = toRad(lng - CENTER.lng)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(CENTER.lat)) * Math.cos(toRad(lat)) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export default function SearchScreenView() {
  const { scope, view } = useLocalSearchParams<{ scope?: string; view?: string }>()
  const router = useRouter()
  const { pros, favorites, appts, role } = useStore()
  const myProsOnly = scope === 'my-pros'
  const [mapView, setMapView] = useState(view === 'map')
  const [selectedPin, setSelectedPin] = useState(0)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [availableToday, setAvailableToday] = useState(false)
  const [nearby, setNearby] = useState(false)
  const [topRated, setTopRated] = useState(false)

  const results = useMemo(
    () =>
      pros.map((pro, index) => {
        const distance = distanceKm(pro.latitude, pro.longitude)
        return {
          id: pro.id,
          slug: pro.slug,
          name: pro.business_name,
          type: pro.profession,
          place: pro.city,
          image: pro.cover_url || pro.avatar_url || photos.hero,
          rating: pro.rating,
          reviews: pro.review_count,
          paused: Boolean(pro.is_paused),
          distance,
          distanceLabel: distance != null ? `${distance.toFixed(1)} km` : pro.city,
          pin: PINS[index % PINS.length],
        }
      }),
    [pros],
  )

  const filtered = results.filter((item) => {
    const q = query.trim().toLowerCase()
    const matchesQuery =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.type.toLowerCase().includes(q) ||
      item.place.toLowerCase().includes(q)
    return (
      matchesQuery &&
      (category === 'All' || item.type === category) &&
      (!nearby || (item.distance != null && item.distance < 3)) &&
      (!availableToday || !item.paused) &&
      (!topRated || item.rating >= 4.8)
    )
  })
  // "My Pros" = favourites plus pros the client has booked with.
  const trusted = useMemo(() => {
    const ids = new Set(favorites)
    if (role === 'client') appts.forEach((appt) => appt.pro_id && ids.add(appt.pro_id))
    return ids
  }, [appts, favorites, role])
  const displayed = myProsOnly ? filtered.filter((item) => trusted.has(item.id)) : filtered
  const active = displayed[selectedPin] ?? displayed[0]

  return (
    <Screen
      current="search"
      nav="client"
      title={myProsOnly ? 'My Pros' : 'Search'}
      contentStyle={{ paddingHorizontal: 18 }}
    >
      {myProsOnly ? (
        <View style={styles.note}>
          <View style={styles.noteIcon}>
            <Icon name="star" size={16} color={colors.white} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.noteTitle}>Your trusted professionals</Text>
            <Text style={styles.noteText}>
              {displayed.length
                ? 'Pros you saved or have booked before.'
                : 'Tap the heart on a pro to keep them here.'}
            </Text>
          </View>
        </View>
      ) : null}

      <View style={styles.searchBox}>
        <Icon name="search" size={20} color={colors.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search service, pro or city"
          placeholderTextColor={colors.muted}
          style={styles.searchInput}
        />
        {query ? (
          <Pressable onPress={() => setQuery('')} hitSlop={8}>
            <Icon name="back" size={16} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip
          label={`Filters${category !== 'All' ? ' · 1' : ''}`}
          active={category !== 'All'}
          onPress={() => setFiltersOpen(true)}
        />
        <Chip label="Available today" active={availableToday} onPress={() => setAvailableToday(!availableToday)} />
        <Chip
          label="4.8+"
          active={topRated}
          onPress={() => {
            setTopRated(!topRated)
            setSelectedPin(0)
          }}
        />
        <Chip
          label="Nearby"
          active={nearby}
          onPress={() => {
            setNearby(!nearby)
            setSelectedPin(0)
          }}
        />
      </ScrollView>

      <View style={styles.head}>
        <Text style={styles.headTitle}>{displayed.length} professionals</Text>
        <Pressable onPress={() => setMapView(!mapView)}>
          <Text style={styles.headAction}>{mapView ? 'List view' : 'Map view'}</Text>
        </Pressable>
      </View>

      {!mapView ? (
        <View style={{ gap: 11 }}>
          {displayed.map((item) => (
            <Pressable
              key={item.id}
              style={styles.result}
              onPress={() => router.push(`/pro/${item.slug}` as never)}
            >
              <Image source={{ uri: item.image }} style={styles.resultImage} />
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={styles.resultName}>{item.name}</Text>
                  <View style={styles.verified}>
                    <Text style={styles.verifiedText}>✓</Text>
                  </View>
                </View>
                <Text style={styles.resultMeta}>
                  {item.type} · {item.place} · {item.distanceLabel}
                </Text>
                <Stars score={item.rating.toFixed(1)} />
              </View>
              <Text style={styles.resultPrice}>
                {item.reviews ? `${item.reviews} reviews` : 'New'}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <View style={styles.map}>
          <View style={styles.mapWater} />
          <View style={styles.mapRoad1} />
          <View style={styles.mapRoad2} />
          <Text style={styles.mapLabel}>Lac de Tunis</Text>
          {displayed.map((item, index) => (
            <Pressable
              key={item.id}
              onPress={() => setSelectedPin(index)}
              style={[
                styles.pin,
                item.pin as never,
                selectedPin === index && styles.pinActive,
              ]}
            >
              <Text style={[styles.pinText, selectedPin === index && { color: colors.white }]}>
                {item.rating.toFixed(1)} ★
              </Text>
            </Pressable>
          ))}
          <Pressable style={styles.locate} onPress={() => setSelectedPin(0)}>
            <Icon name="locate" size={18} color={colors.violet} />
          </Pressable>
          {active ? (
            <Pressable
              style={styles.mapCard}
              onPress={() => router.push(`/pro/${active.slug}` as never)}
            >
              <Image source={{ uri: active.image }} style={styles.mapImage} />
              <View style={{ flex: 1 }}>
                <Text style={styles.resultName}>{active.name}</Text>
                <Text style={styles.resultMeta}>
                  {active.type} · {active.place} · {active.distanceLabel}
                </Text>
                <Stars score={active.rating.toFixed(1)} />
              </View>
              <Text style={styles.resultPrice}>
                {active.reviews ? `${active.reviews} reviews` : 'New'}
              </Text>
              <Icon name="chevron" size={14} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
      )}

      <Sheet visible={filtersOpen} onClose={() => setFiltersOpen(false)} maxHeight="70%">
        <Text style={styles.sheetTitle}>Filter professionals</Text>
        <Text style={styles.filterLabel}>CATEGORY</Text>
        <View style={styles.filterRow}>
          {['All', 'Barber', 'Onglerie', 'Mechanic', 'Spa'].map((option) => (
            <Pressable
              key={option}
              onPress={() => {
                setCategory(option)
                setSelectedPin(0)
              }}
              style={[styles.filterBtn, category === option && styles.filterBtnActive]}
            >
              <Text style={[styles.filterBtnText, category === option && { color: colors.white }]}>
                {option}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.filterLabel}>REFINE</Text>
        <View style={{ gap: 8 }}>
          <Toggle
            label="Available today"
            description="Only show pros with a slot today."
            value={availableToday}
            onChange={setAvailableToday}
          />
          <Toggle
            label="Within 3 km"
            description="Keep the trip short."
            value={nearby}
            onChange={(value) => {
              setNearby(value)
              setSelectedPin(0)
            }}
          />
        </View>
        <View style={styles.sheetActions}>
          <Button
            label="Reset"
            variant="soft"
            small
            style={{ flex: 1 }}
            onPress={() => {
              setCategory('All')
              setAvailableToday(false)
              setNearby(false)
              setTopRated(false)
              setQuery('')
              setSelectedPin(0)
            }}
          />
          <Button
            label={`Show ${displayed.length} results`}
            small
            style={{ flex: 1 }}
            onPress={() => setFiltersOpen(false)}
          />
        </View>
      </Sheet>
    </Screen>
  )
}

const styles = StyleSheet.create({
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: '#FFF8E8',
    borderRadius: 14,
    padding: 12,
    marginTop: 4,
    marginBottom: 12,
  },
  noteIcon: {
    width: 35,
    height: 35,
    borderRadius: 18,
    backgroundColor: '#FFB424',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteTitle: { fontFamily: fonts.bold, fontSize: 10, color: colors.ink },
  noteText: { fontFamily: fonts.regular, fontSize: 8, color: colors.muted, marginTop: 3 },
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
  searchText: { fontFamily: fonts.medium, fontSize: 13, color: colors.muted },
  searchInput: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.ink,
    outlineStyle: 'none' as never,
  },
  chips: { gap: 8, marginTop: 18 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22, marginBottom: 14 },
  headTitle: { fontFamily: fonts.bold, fontSize: 13, color: colors.ink },
  headAction: { fontFamily: fonts.bold, fontSize: 11, color: colors.violet },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 10,
    ...softShadow,
  },
  resultImage: { width: 78, height: 78, borderRadius: 12 },
  resultName: { fontFamily: fonts.bold, fontSize: 11, color: colors.ink },
  resultMeta: { fontFamily: fonts.regular, fontSize: 9, color: colors.muted, marginVertical: 5 },
  resultPrice: { fontFamily: fonts.bold, fontSize: 10, color: colors.ink },
  verified: {
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: colors.violet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedText: { fontFamily: fonts.bold, fontSize: 9, color: colors.white },
  map: {
    height: 500,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#DFE8DF',
  },
  mapWater: {
    position: 'absolute',
    right: -55,
    top: -60,
    width: 180,
    height: 280,
    borderRadius: 90,
    backgroundColor: '#C8E1E4',
    transform: [{ rotate: '18deg' }],
  },
  mapRoad1: {
    position: 'absolute',
    left: '10%',
    top: '30%',
    width: '85%',
    height: 12,
    backgroundColor: 'rgba(255,255,255,0.9)',
    transform: [{ rotate: '-28deg' }],
  },
  mapRoad2: {
    position: 'absolute',
    left: '20%',
    top: '60%',
    width: '75%',
    height: 10,
    backgroundColor: 'rgba(255,255,255,0.9)',
    transform: [{ rotate: '14deg' }],
  },
  mapLabel: {
    position: 'absolute',
    right: 16,
    top: 65,
    fontFamily: fonts.regular,
    fontSize: 9,
    fontStyle: 'italic',
    color: '#659399',
  },
  pin: {
    position: 'absolute',
    backgroundColor: colors.white,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: radius.pill,
    ...shadow,
  },
  pinActive: { backgroundColor: colors.violet, transform: [{ scale: 1.1 }] },
  pinText: { fontFamily: fonts.extrabold, fontSize: 9, color: colors.ink },
  locate: {
    position: 'absolute',
    right: 13,
    bottom: 108,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  mapCard: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    ...shadow,
  },
  mapImage: { width: 58, height: 58, borderRadius: 12 },
  sheetTitle: { fontFamily: fonts.extrabold, fontSize: 22, color: colors.ink },
  filterLabel: {
    fontFamily: fonts.extrabold,
    fontSize: 9,
    color: colors.muted,
    letterSpacing: 0.4,
    marginTop: 16,
    marginBottom: 8,
  },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterBtn: {
    flex: 1,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 11,
    paddingVertical: 11,
    alignItems: 'center',
  },
  filterBtnActive: { backgroundColor: colors.violet, borderColor: colors.violet },
  filterBtnText: { fontFamily: fonts.bold, fontSize: 9, color: colors.ink },
  sheetActions: { flexDirection: 'row', gap: 9, marginTop: 18 },
})
