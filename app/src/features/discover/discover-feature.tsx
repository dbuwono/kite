import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, {
  interpolate,
  useAnimatedRef,
  useAnimatedStyle,
  useReducedMotion,
  useScrollOffset,
  useSharedValue,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useMatches } from '@/features/match/data-access/match-provider'
import { chatWith, usdc } from '@/features/match/util/match-book'
import { whereLine } from '@/features/people/distance'
import { deck } from '@/features/people/people'
import { usePlace } from '@/features/people/use-place'
import { useMe } from '@/features/profile/data-access/profile-provider'
import { wants } from '@/features/profile/util/profile'
import { WorldUiBadge } from '@/features/world/ui/world-ui-badge'
import { color, font, screenTitle } from '@/ui/theme'
import { UiKite } from '@/ui/ui-kite'
import { UiAvatar } from '@/ui/ui-photo'
import { UiQuietButton } from '@/ui/ui-quiet-button'
import { useTabBarInset } from '@/ui/use-tab-bar-inset'

import { introSeen, markIntroSeen } from './data-access/intro-store'
import { DiscoverUiCard, type Choice } from './ui/discover-ui-card'
import { DiscoverUiStory } from './ui/discover-ui-story'

const HEADER = 60
const GAP = 14
// How much of the photo stays in view above the story.
const PEEK = 200

export function DiscoverFeature() {
  const insets = useSafeAreaInsets()
  const tabBar = useTabBarInset()
  const router = useRouter()
  const me = useMe()
  const { blurOf, book } = useMatches()
  const [passed, setPassed] = useState<string[]>([])
  const [swiped, setSwiped] = useState(false)
  const [intro, setIntro] = useState(() => !introSeen())
  // Not over the intro, where the question would cover the lesson.
  const place = usePlace(!intro)
  const [page, setPage] = useState(0)
  const still = useReducedMotion()
  const scroll = useAnimatedRef<Animated.ScrollView>()
  const offset = useScrollOffset(scroll)

  const unmatched = deck.filter((person) => wants(me.show, person.gender) && !chatWith(book, person.id))
  const waiting = unmatched.filter((person) => !passed.includes(person.id))
  const [person, next] = waiting
  const away = useSharedValue(0)

  const top = insets.top + 8
  // Before you scroll, the card fills the page down to the tab bar.
  const height = page - top - HEADER - GAP - tabBar

  // The story starts under the glass tab bar, so it only shows once you scroll. It leaves with the card.
  const story = useAnimatedStyle(() => ({
    opacity: interpolate(offset.get(), [0, 90], [0, 1], 'clamp') * (1 - away.get()),
  }))
  const cover = useAnimatedStyle(() => ({ opacity: interpolate(offset.get(), [0, 20], [0, 1], 'clamp') }))

  const endIntro = () => {
    if (!intro) return
    markIntroSeen()
    setIntro(false)
    setSwiped(true)
  }

  const choose = (choice: Choice) => {
    if (!person) return
    endIntro()
    setSwiped(true)
    scroll.current?.scrollTo({ animated: !still, y: 0 })
    if (choice === 'like' && person.likesYou) router.push({ pathname: '/matched/[id]', params: { id: person.id } })
    else setPassed([...passed, person.id])
  }

  return (
    <View onLayout={({ nativeEvent }) => setPage(nativeEvent.layout.height)} style={styles.screen}>
      <Animated.ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: tabBar + 16, paddingTop: top }]}
        ref={scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.brand}>
            <UiKite size={38} />
            <Text accessibilityRole="header" style={screenTitle}>
              Kite
            </Text>
            <WorldUiBadge />
          </View>
          <Pressable
            accessibilityLabel={`Your balance, $${usdc(book.balance)}`}
            accessibilityRole="button"
            onPress={() => router.navigate('/you')}
            style={styles.you}
          >
            <Text maxFontSizeMultiplier={1.2} style={styles.balance}>
              ${usdc(book.balance)}
            </Text>
            <UiAvatar {...me.face} size={46} />
          </Pressable>
        </View>

        {person ? (
          <>
            <View style={[styles.stack, { height }]}>
              {[next, person].map((shown) =>
                shown && page ? (
                  <DiscoverUiCard
                    away={away}
                    blur={blurOf(shown.id)}
                    front={shown === person}
                    intro={intro}
                    key={shown.id}
                    nudge={!swiped && !intro && shown === person}
                    onChoose={choose}
                    onIntroDone={endIntro}
                    onMore={() => scroll.current?.scrollTo({ animated: !still, y: HEADER + height - PEEK })}
                    person={shown}
                    where={whereLine(shown.home, place)}
                  />
                ) : null,
              )}
            </View>
            <Animated.View style={story}>
              <DiscoverUiStory person={person} />
            </Animated.View>
          </>
        ) : (
          <View style={styles.empty}>
            <UiKite size={120} />
            <Text style={styles.emptyTitle}>That was everyone for now</Text>
            {unmatched.length ? (
              <UiQuietButton onPress={() => setPassed([])} title="See them again" />
            ) : (
              <UiQuietButton onPress={() => router.navigate('/chats')} title="Go to your chats" />
            )}
          </View>
        )}
      </Animated.ScrollView>
      <Animated.View pointerEvents="none" style={[styles.cover, { height: insets.top }, cover]} />
    </View>
  )
}

const styles = StyleSheet.create({
  body: { flexGrow: 1 },
  brand: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  // Keeps the clock readable while the photo scrolls under it.
  cover: { backgroundColor: color.ground, left: 0, position: 'absolute', right: 0, top: 0 },
  balance: { color: color.ink, fontFamily: font.number, fontSize: 21, letterSpacing: -0.4 },
  empty: { alignItems: 'center', flex: 1, gap: 22, justifyContent: 'center', padding: 32 },
  emptyTitle: { color: color.ink, fontFamily: font.heavy, fontSize: 28, letterSpacing: -0.6, textAlign: 'center' },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    height: HEADER,
    paddingBottom: GAP,
    paddingHorizontal: 20,
  },
  screen: { backgroundColor: color.ground, flex: 1 },
  stack: { marginHorizontal: 20 },
  you: { alignItems: 'center', flexDirection: 'row', gap: 12 },
})
