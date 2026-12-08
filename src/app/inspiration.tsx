import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Image, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native'

import { Screen } from '../components/layout'
import { Icon } from '../components/ui'
import { fetchAllPortfolio } from '../lib/api'
import { useStore } from '../lib/store'
import { colors, fonts, radius, softShadow } from '../lib/theme'
import type { PortfolioItem } from '../lib/types'

const FILTERS = ['For you', 'Barber', 'Onglerie', 'Mechanic', 'Spa']

export default function InspirationScreen() {
  const router = useRouter()
  const { pros, showToast } = useStore()
  const [filter, setFilter] = useState('For you')
  const [items, setItems] = useState<PortfolioItem[]>([])
  const [likedIds, setLikedIds] = useState<Set<string | number>>(new Set())

  useEffect(() => {
    let active = true
    fetchAllPortfolio().then((rows) => {
      if (active) setItems(rows)
    })
    return () => {
      active = false
    }
  }, [])

  const feed = items
    .map((item) => {
      const pro = pros.find((entry) => entry.id === item.pro_id)
      return {
        ...item,
        proName: pro?.owner_name || pro?.business_name || 'Ravoo pro',
        proSlug: pro?.slug,
        profession: pro?.profession || 'Barber',
      }
    })
    .filter((item) => item.proSlug && (filter === 'For you' || item.profession === filter))

  return (
    <Screen current="inspiration" nav="client" title="Inspiration" contentStyle={{ paddingHorizontal: 18 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {FILTERS.map((item) => (
          <Pressable
            key={item}
            onPress={() => setFilter(item)}
            style={[styles.chip, filter === item && styles.chipActive]}
          >
            <Text style={[styles.chipText, filter === item && { color: colors.white }]}>{item}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {feed.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>
            {items.length === 0 ? 'No work shared yet.' : 'No work in this category yet.'}
          </Text>
        </View>
      ) : (
        <View style={{ gap: 18, marginTop: 18 }}>
          {feed.map((item) => (
            <View key={String(item.id)} style={styles.card}>
              <View style={styles.imageWrap}>
                <Image source={{ uri: item.image }} style={styles.image} />
                <Pressable
                  style={styles.bookBtn}
                  onPress={() => {
                    const target = item.service ? `?service=${encodeURIComponent(item.service)}` : ''
                    router.push(`/book/${item.proSlug}${target}` as never)
                  }}
                >
                  <Text style={styles.bookText}>Book this style</Text>
                </Pressable>
              </View>
              <Pressable
                style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 11 }}
                onPress={() => router.push(`/pro/${item.proSlug}` as never)}
              >
                <Text style={styles.name}>{item.proName}</Text>
                <View style={styles.verified}>
                  <Text style={styles.verifiedText}>✓</Text>
                </View>
              </Pressable>
              <Text style={styles.caption}>
                {item.caption || item.service}
                {item.price ? ` · ${item.price} DT` : ''}
              </Text>
              <View style={styles.footRow}>
                <Pressable
                  style={styles.actionBtn}
                  onPress={() => {
                    setLikedIds((prev) => {
                      const next = new Set(prev)
                      if (next.has(item.id)) {
                        next.delete(item.id)
                        showToast('Removed from saved inspiration')
                      } else {
                        next.add(item.id)
                        showToast('Saved to inspiration')
                      }
                      return next
                    })
                  }}
                >
                  <Icon
                    name="heart"
                    size={15}
                    color={likedIds.has(item.id) ? colors.coral : colors.muted}
                  />
                  <Text style={[styles.meta, likedIds.has(item.id) && { color: colors.coral, fontFamily: fonts.bold }]}>
                    {item.saves + (likedIds.has(item.id) ? 1 : 0)} saves
                  </Text>
                </Pressable>

                <Pressable
                  style={styles.actionBtn}
                  onPress={async () => {
                    try {
                      await Share.share({
                        message: `Check out this style by ${item.proName} on Ravoo: ${item.caption || item.service || ''}`,
                      })
                    } catch {}
                  }}
                >
                  <Icon name="share" size={14} color={colors.muted} />
                  <Text style={styles.meta}>Share</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  chips: { gap: 8, marginTop: 2 },
  empty: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: 24,
    marginTop: 18,
    alignItems: 'center',
  },
  emptyText: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted },
  chip: { backgroundColor: colors.white, paddingHorizontal: 15, paddingVertical: 10, borderRadius: radius.pill },
  chipActive: { backgroundColor: colors.ink },
  chipText: { fontFamily: fonts.bold, fontSize: 11, color: colors.ink },
  card: { backgroundColor: colors.white, borderRadius: 19, padding: 12, ...softShadow },
  imageWrap: { height: 310, borderRadius: 14, overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  bookBtn: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    backgroundColor: colors.violet,
    paddingHorizontal: 14,
    minHeight: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookText: { fontFamily: fonts.bold, fontSize: 9, color: colors.white },
  name: { fontFamily: fonts.bold, fontSize: 11, color: colors.ink },
  verified: {
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: colors.violet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedText: { fontFamily: fonts.bold, fontSize: 9, color: colors.white },
  caption: { fontFamily: fonts.regular, fontSize: 9, color: colors.muted, marginTop: 4 },
  footRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 },
  meta: { fontFamily: fonts.regular, fontSize: 9, color: colors.muted },
})
