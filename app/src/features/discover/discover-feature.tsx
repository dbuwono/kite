import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useSharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useMatches } from '@/features/match/data-access/match-provider'
import { chatWith, usdc } from '@/features/match/util/match-book'
import { deck, you } from '@/features/people/people'
import { color, font } from '@/ui/theme'
import { UiKite } from '@/ui/ui-kite'
import { UiAvatar } from '@/ui/ui-photo'
import { UiQuietButton } from '@/ui/ui-quiet-button'
import { useTabBarInset } from '@/ui/use-tab-bar-inset'

import { DiscoverUiCard, type Choice } from './ui/discover-ui-card'

export function DiscoverFeature() {
  const insets = useSafeAreaInsets()
  const tabBar = useTabBarInset()
  const router = useRouter()
  const { book } = useMatches()
  const [passed, setPassed] = useState<string[]>([])
  const [swiped, setSwiped] = useState(false)
  const [height, setHeight] = useState(0)

  const unmatched = deck.filter((person) => !chatWith(book, person.id))
  const waiting = unmatched.filter((person) => !passed.includes(person.id))
  const [person, next] = waiting
  const away = useSharedValue(0)

  const choose = (choice: Choice) => {
    if (!person) return
    setSwiped(true)
    if (choice === 'like' && person.likesYou) router.push({ pathname: '/matched/[id]', params: { id: person.id } })
    else setPassed([...passed, person.id])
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
        <View onLayout={({ nativeEvent }) => setHeight(nativeEvent.layout.height)} style={styles.stack}>
          {[next, person].map((shown) =>
            shown && height ? (
              <DiscoverUiCard
                away={away}
                front={shown === person}
                height={height}
                key={shown.id}
                nudge={!swiped && shown === person}
                onChoose={choose}
                person={shown}
              />
            ) : null,
          )}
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
  balance: {
    backgroundColor: color.panel,
    borderRadius: 17,
    height: 46,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  balanceText: { color: color.ink, fontFamily: font.bold, fontSize: 17 },
  brand: { color: color.ink, fontFamily: font.heavy, fontSize: 32, letterSpacing: -0.8 },
  empty: { alignItems: 'center', flex: 1, gap: 22, justifyContent: 'center', padding: 32 },
  emptyTitle: { color: color.ink, fontFamily: font.heavy, fontSize: 28, letterSpacing: -0.6, textAlign: 'center' },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 14,
    paddingHorizontal: 20,
  },
  screen: { backgroundColor: color.ground, flex: 1 },
  stack: { flex: 1, marginBottom: 14, marginHorizontal: 20 },
  you: { flexDirection: 'row', gap: 10 },
})
