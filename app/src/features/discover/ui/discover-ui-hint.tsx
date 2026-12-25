import { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'

import { color, font } from '@/ui/theme'
import { UiIcon } from '@/ui/ui-icon'

const ease = Easing.inOut(Easing.quad)

/** Shows how to swipe: a small card leans to Like, then to Pass, again and again. */
export function DiscoverUiHint() {
  const still = useReducedMotion()
  // 1 leans right to Like, -1 leans left to Pass.
  const lean = useSharedValue(0)

  useEffect(() => {
    if (still) return
    // The first lean runs together with the big card, which moves once.
    const round = withSequence(
      withDelay(900, withTiming(1, { duration: 420, easing: ease })),
      withTiming(-1, { duration: 620, easing: ease }),
      withTiming(0, { duration: 420, easing: ease }),
    )
    lean.set(withRepeat(round, -1))
  }, [lean, still])

  const card = useAnimatedStyle(() => ({
    transform: [{ translateX: lean.get() * 12 }, { rotate: `${lean.get() * 18}deg` }],
  }))
  const heart = useAnimatedStyle(() => ({ opacity: lean.get() < -0.3 ? 0 : 1 }))
  const cross = useAnimatedStyle(() => ({ opacity: lean.get() < -0.3 ? 1 : 0 }))

  return (
    <View pointerEvents="none" style={styles.row}>
      <Side lean={lean} side={-1} title="Pass" />
      <View style={styles.cards}>
        <View style={[styles.card, styles.ghost, { transform: [{ rotate: '-20deg' }] }]} />
        <View style={[styles.card, styles.ghost, { transform: [{ rotate: '20deg' }] }]} />
        <Animated.View style={[styles.card, styles.solid, card]}>
          <Animated.View style={[styles.icon, heart]}>
            <UiIcon color={color.red} name="heart" size={20} />
          </Animated.View>
          <Animated.View style={[styles.icon, cross]}>
            <UiIcon color={color.ink} name="close" size={20} />
          </Animated.View>
        </Animated.View>
      </View>
      <Side lean={lean} side={1} title="Like" />
    </View>
  )
}

/** One way out: its name over a thin curved arrow, which steps forward when the card leans that way. */
function Side({ lean, side, title }: { lean: SharedValue<number>; side: 1 | -1; title: string }) {
  const pulled = useAnimatedStyle(() => ({ transform: [{ translateX: side * Math.max(0, lean.get() * side) * 6 }] }))
  return (
    <Animated.View style={[styles.side, { alignItems: side > 0 ? 'flex-end' : 'flex-start' }, pulled]}>
      <Text maxFontSizeMultiplier={1.2} style={styles.title}>
        {title}
      </Text>
      <Svg height={36} style={side < 0 && styles.flip} viewBox="242 686 97 36" width={97}>
        <Path
          d="M244 716C276 722 312 714 336 690M323 690.5L336 690L333.5 703"
          fill="none"
          stroke={color.white}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2.2}
        />
      </Svg>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: 9, height: 48, position: 'absolute', transformOrigin: '50% 140%', width: 34 },
  cards: { alignItems: 'center', flex: 1, height: 52 },
  flip: { transform: [{ scaleX: -1 }] },
  ghost: { borderColor: color.white, borderWidth: 2, opacity: 0.5 },
  icon: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  row: { alignItems: 'flex-end', flexDirection: 'row', marginTop: 22 },
  side: { gap: 8 },
  solid: { backgroundColor: color.white },
  title: { color: color.white, fontFamily: font.bold, fontSize: 19, letterSpacing: -0.2 },
})
