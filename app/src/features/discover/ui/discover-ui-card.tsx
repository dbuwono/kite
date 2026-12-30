import { useEffect, type ReactNode } from 'react'
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler'
import Animated, {
  Easing,
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { scheduleOnRN } from 'react-native-worklets'

import type { Person } from '@/features/people/people'
import { color, font } from '@/ui/theme'
import { UiIcon } from '@/ui/ui-icon'
import { UiKite } from '@/ui/ui-kite'
import { UiPhoto } from '@/ui/ui-photo'

import { DiscoverUiHint } from './discover-ui-hint'
import { DiscoverUiIntro, LEAN } from './discover-ui-intro'

export type Choice = 'like' | 'pass'

type Props = {
  /** How far the front card is on its way out, 0 to 1. The front card writes it, the one behind follows it. */
  away: SharedValue<number>
  blur: number
  front: boolean
  /** The first card ever: it shows how to swipe until you touch it. */
  intro: boolean
  /** Leans the card each way once, to show that it moves. */
  nudge: boolean
  onChoose: (choice: Choice) => void
  onIntroDone: () => void
  onMore: () => void
  person: Person
  /** Where they are, as far as we may say. */
  where: string | null
}

// A drag this long decides, and so does a shorter one that is thrown.
const FAR = 110
const FAST = 800
const NUDGE = 56

const settle = { damping: 18, mass: 1, stiffness: 220 }

const spoken = ({ age, bio, name, sample, says }: Person, where: string | null) =>
  [
    `${name}, ${age}`,
    where,
    bio,
    says,
    sample?.about,
    ...(sample?.answers ?? []).map(({ ask, answer }) => `${ask}: ${answer}`),
  ]
    .filter(Boolean)
    .join('. ')

export function DiscoverUiCard({
  away,
  blur,
  front,
  intro,
  nudge,
  onChoose,
  onIntroDone,
  onMore,
  person,
  where,
}: Props) {
  const { width } = useWindowDimensions()
  const still = useReducedMotion()
  const x = useSharedValue(0)
  const y = useSharedValue(0)
  const leaning = front && nudge && !still

  // Lean each way once, so people see that the card moves and what each side means.
  useEffect(() => {
    if (!leaning) return
    const lean = { duration: 420, easing: Easing.inOut(Easing.quad) }
    x.set(
      withDelay(
        900,
        withSequence(withTiming(NUDGE, lean), withTiming(-NUDGE, { ...lean, duration: 620 }), withSpring(0, settle)),
      ),
    )
  }, [leaning, x])

  const teaching = front && intro
  useEffect(() => {
    if (!teaching || still) return
    const lean = { duration: 620, easing: Easing.inOut(Easing.quad) }
    const round = withSequence(
      withDelay(700, withTiming(LEAN, lean)),
      withDelay(500, withTiming(-LEAN, { ...lean, duration: 900 })),
      withDelay(500, withTiming(0, lean)),
    )
    x.set(withRepeat(round, -1))
  }, [teaching, still, x])

  useAnimatedReaction(
    () => Math.min(1, Math.abs(x.get()) / FAR),
    (amount) => {
      if (front) away.set(amount)
    },
    [front],
  )

  const pan = usePanGesture({
    activeOffsetX: [-10, 10],
    enabled: front,
    // Up and down scrolls the page.
    failOffsetY: [-14, 14],
    onActivate: () => {
      'worklet'
      if (intro) scheduleOnRN(onIntroDone)
    },
    onUpdate: (event) => {
      'worklet'
      x.set(event.translationX)
      y.set(event.translationY * 0.25)
    },
    onDeactivate: (event) => {
      'worklet'
      const side = Math.sign(event.translationX)
      const thrown = Math.abs(event.velocityX) > FAST && Math.sign(event.velocityX) === side
      if (event.canceled || !(thrown || Math.abs(event.translationX) > FAR)) {
        x.set(withSpring(0, settle))
        y.set(withSpring(0, settle))
        return
      }
      const out = withTiming(side * width * 1.4, { duration: 210, easing: Easing.out(Easing.quad) }, (finished) => {
        'worklet'
        if (finished) scheduleOnRN(onChoose, side > 0 ? 'like' : 'pass')
      })
      // A match opens over this page. The card goes back to its place under it, for "Not now".
      x.set(withSequence(out, withDelay(700, withTiming(0, { duration: 0 }))))
      y.set(withDelay(910, withTiming(0, { duration: 0 })))
    },
  })

  const place = useAnimatedStyle(() =>
    front
      ? {
          opacity: 1,
          transform: [{ translateX: x.get() }, { translateY: y.get() }, { rotate: `${(x.get() / width) * 14}deg` }],
        }
      : {
          opacity: interpolate(away.get(), [0, 1], [0.55, 1]),
          transform: [
            { translateX: 0 },
            { translateY: 0 },
            { rotate: `${interpolate(away.get(), [0, 1], [2.5, 0])}deg` },
          ],
        },
  )

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        accessibilityActions={[
          { label: `Like ${person.name}`, name: 'like' },
          { label: `Pass on ${person.name}`, name: 'pass' },
          // The card reads as one thing, so its button needs an action of its own.
          ...(person.sample ? [] : [{ label: `Report or block ${person.name}`, name: 'more' }]),
        ]}
        accessibilityElementsHidden={!front}
        accessibilityHint="Swipe right to like, left to pass"
        accessibilityLabel={spoken(person, where)}
        accessible
        importantForAccessibility={front ? 'yes' : 'no-hide-descendants'}
        onAccessibilityAction={({ nativeEvent: { actionName } }) =>
          actionName === 'more' ? onMore() : onChoose(actionName as Choice)
        }
        style={[styles.card, place]}
      >
        <UiPhoto alt="" blur={blur} focus={person.focus} source={person.photo} style={StyleSheet.absoluteFill} />
        <Svg height="100%" pointerEvents="none" style={StyleSheet.absoluteFill} width="100%">
          <Defs>
            <LinearGradient id="shade" x1="0" x2="0" y1="0" y2="1">
              <Stop offset="0.45" stopColor={color.ink} stopOpacity={0} />
              <Stop offset="0.68" stopColor={color.ink} stopOpacity={0.6} />
              <Stop offset="1" stopColor={color.ink} stopOpacity={0.92} />
            </LinearGradient>
          </Defs>
          <Rect fill="url(#shade)" height="100%" width="100%" />
        </Svg>
        <View style={[styles.chip, styles.rate]}>
          <UiKite size={20} />
          <Text style={styles.chipText}>{person.says}</Text>
        </View>
        <View style={[styles.about, teaching && styles.away]}>
          {where ? (
            <View style={styles.chip}>
              <UiIcon color={color.white} name="pin" size={16} />
              <Text style={styles.chipText}>{where}</Text>
            </View>
          ) : null}
          <View style={styles.nameRow}>
            <View style={styles.who}>
              <Text maxFontSizeMultiplier={1.2} style={styles.name}>
                {person.name}
              </Text>
              <Text maxFontSizeMultiplier={1.2} style={styles.age}>
                {person.age}
              </Text>
            </View>
            <Pressable
              accessibilityLabel={person.sample ? `More about ${person.name}` : `Report or block ${person.name}`}
              accessibilityRole="button"
              hitSlop={8}
              onPress={onMore}
              style={styles.more}
            >
              <UiIcon color={color.white} name={person.sample ? 'up' : 'dots'} size={22} />
            </Pressable>
          </View>
          <Text style={styles.bio}>{person.bio}</Text>
          <DiscoverUiHint />
        </View>
        {teaching ? (
          <DiscoverUiIntro
            onClose={() => {
              x.set(withSpring(0, settle))
              onIntroDone()
            }}
            x={x}
          />
        ) : (
          <>
            <Stamp side={1} x={x}>
              <UiIcon color={color.white} name="heart" size={56} />
            </Stamp>
            <Stamp side={-1} x={x}>
              <UiIcon color={color.ink} name="close" size={56} />
            </Stamp>
          </>
        )}
      </Animated.View>
    </GestureDetector>
  )
}

function Stamp({ children, side, x }: { children: ReactNode; side: 1 | -1; x: SharedValue<number> }) {
  const shown = useAnimatedStyle(() => {
    const amount = Math.min(1, Math.max(0, (x.get() * side) / FAR))
    return { opacity: Math.min(1, amount * 1.6), transform: [{ scale: 0.6 + amount * 0.4 }] }
  })
  return (
    <View pointerEvents="none" style={styles.stampBox}>
      <Animated.View style={[styles.stamp, { backgroundColor: side > 0 ? color.red : color.white }, shown]}>
        {children}
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  about: { bottom: 26, left: 24, position: 'absolute', right: 24 },
  age: { color: color.white, fontFamily: font.heavy, fontSize: 26 },
  away: { opacity: 0 },
  bio: { color: color.white, fontFamily: font.body, fontSize: 17, lineHeight: 23 },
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
  more: {
    alignItems: 'center',
    backgroundColor: 'rgba(20,20,20,0.55)',
    borderRadius: 22,
    height: 44,
    justifyContent: 'center',
    marginLeft: 'auto',
    marginTop: 20,
    width: 44,
  },
  name: { color: color.white, fontFamily: font.heavy, fontSize: 68, letterSpacing: -2, lineHeight: 80 },
  nameRow: { flexDirection: 'row' },
  rate: { left: 18, position: 'absolute', top: 18 },
  stamp: { alignItems: 'center', borderRadius: 56, height: 112, justifyContent: 'center', width: 112 },
  stampBox: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  who: { alignItems: 'baseline', flexDirection: 'row', gap: 8 },
})
