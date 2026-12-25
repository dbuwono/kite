import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

import { useMatches } from '@/features/match/data-access/match-provider'
import { chatWith, usdc } from '@/features/match/util/match-book'
import { deck, you } from '@/features/people/people'
import { color, font } from '@/ui/theme'
import { UiButton } from '@/ui/ui-button'
import { UiIcon } from '@/ui/ui-icon'
import { UiKite } from '@/ui/ui-kite'
import { UiAvatar, UiPhoto } from '@/ui/ui-photo'
import { UiQuietButton } from '@/ui/ui-quiet-button'
import { useTabBarInset } from '@/ui/use-tab-bar-inset'

export function DiscoverFeature() {
  const insets = useSafeAreaInsets()
  const tabBar = useTabBarInset()
  const router = useRouter()
  const { book } = useMatches()
  const [passed, setPassed] = useState<string[]>([])

  const unmatched = deck.filter((person) => !chatWith(book, person.id))
  const waiting = unmatched.filter((person) => !passed.includes(person.id))
  const person = waiting[0]
  const behind = deck.filter((other) => other.id !== person?.id)

  const pass = () => person && setPassed([...passed, person.id])
  const like = () => {
    if (person?.likesYou) router.push({ pathname: '/matched/[id]', params: { id: person.id } })
    else pass()
  }

  return (
    <View style={[styles.screen, { paddingBottom: tabBar, paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.brand}>
          Kite
        </Text>
        <Pressable
          accessibilityLabel={`Your balance, ${usdc(book.balance)} USDC`}
          accessibilityRole="button"
          onPress={() => router.navigate('/you')}
          style={styles.you}
        >
          <View style={styles.balance}>
            <Text maxFontSizeMultiplier={1.2} style={styles.balanceText}>
              {usdc(book.balance)} USDC
            </Text>
          </View>
          <UiAvatar focus={you.focus} size={46} source={you.photo} />
        </Pressable>
      </View>

      {person ? (
        <View style={styles.stack}>
          {behind.slice(0, 2).map((other, i) => (
            <UiPhoto
              alt=""
              focus={other.focus}
              key={other.id}
              source={other.photo}
              style={[styles.card, styles.behind, { transform: [{ rotate: i ? '-2.5deg' : '2.5deg' }] }]}
            />
          ))}
          <View style={styles.card}>
            <UiPhoto
              alt={`${person.name}, ${person.age}`}
              focus={person.focus}
              source={person.photo}
              style={StyleSheet.absoluteFill}
            />
            <Svg height="100%" pointerEvents="none" style={StyleSheet.absoluteFill} width="100%">
              <Defs>
                <LinearGradient id="shade" x1="0" x2="0" y1="0" y2="1">
                  <Stop offset="0.45" stopColor={color.ink} stopOpacity={0} />
                  <Stop offset="1" stopColor={color.ink} stopOpacity={0.9} />
                </LinearGradient>
              </Defs>
              <Rect fill="url(#shade)" height="100%" width="100%" />
            </Svg>
            <View style={[styles.chip, styles.rate]}>
              <UiKite size={20} />
              <Text style={styles.chipText}>Replies to {person.replyRate}</Text>
            </View>
            <View style={styles.about}>
              <View style={styles.chip}>
                <UiIcon color={color.white} name="pin" size={16} />
                <Text style={styles.chipText}>{person.distance}</Text>
              </View>
              <View style={styles.nameRow}>
                <Text accessibilityRole="header" maxFontSizeMultiplier={1.2} style={styles.name}>
                  {person.name}
                </Text>
                <Text maxFontSizeMultiplier={1.2} style={styles.age}>
                  {person.age}
                </Text>
              </View>
              <Text style={styles.bio}>{person.bio}</Text>
              <View style={styles.actions}>
                <UiButton label={`Pass on ${person.name}`} onPress={pass} style={styles.pass} tone="plain">
                  <UiIcon color={color.ink} name="close" size={26} />
                </UiButton>
                <UiButton label={`Like ${person.name}`} onPress={like} style={styles.like}>
                  <UiIcon color={color.white} name="heart" size={30} />
                </UiButton>
              </View>
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.empty}>
          <UiKite size={120} />
          <Text style={styles.emptyTitle}>That was everyone nearby</Text>
          {unmatched.length ? <UiQuietButton onPress={() => setPassed([])} title="See them again" /> : null}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  about: { bottom: 18, left: 20, position: 'absolute', right: 20 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  age: { color: color.white, fontFamily: font.heavy, fontSize: 26, marginTop: 10 },
  balance: {
    backgroundColor: color.panel,
    borderRadius: 17,
    height: 46,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  balanceText: { color: color.ink, fontFamily: font.bold, fontSize: 17 },
  behind: { opacity: 0.55 },
  bio: { color: color.white, fontFamily: font.body, fontSize: 17, lineHeight: 23 },
  brand: { color: color.ink, fontFamily: font.heavy, fontSize: 32, letterSpacing: -0.8 },
  card: { borderRadius: 40, bottom: 0, left: 0, overflow: 'hidden', position: 'absolute', right: 0, top: 0 },
  chip: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(20,20,20,0.55)',
    borderRadius: 18,
    flexDirection: 'row',
    gap: 7,
    minHeight: 34,
    paddingHorizontal: 13,
  },
  chipText: { color: color.white, fontFamily: font.bold, fontSize: 15 },
  empty: { alignItems: 'center', flex: 1, gap: 22, justifyContent: 'center', padding: 32 },
  emptyTitle: { color: color.ink, fontFamily: font.heavy, fontSize: 28, letterSpacing: -0.6, textAlign: 'center' },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 14,
    paddingHorizontal: 20,
  },
  like: { flex: 1 },
  name: { color: color.white, fontFamily: font.heavy, fontSize: 68, letterSpacing: -2, lineHeight: 80 },
  nameRow: { flexDirection: 'row', gap: 8 },
  pass: { width: 74 },
  rate: { left: 18, position: 'absolute', top: 18 },
  screen: { backgroundColor: color.ground, flex: 1 },
  stack: { flex: 1, marginBottom: 14, marginHorizontal: 20 },
  you: { flexDirection: 'row', gap: 10 },
})
