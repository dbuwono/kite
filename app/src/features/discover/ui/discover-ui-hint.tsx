import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated'

import { color } from '@/ui/theme'
import { UiIcon } from '@/ui/ui-icon'

import { DiscoverUiSide } from './discover-ui-side'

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
      <DiscoverUiSide lean={lean} side={-1} title="Pass" />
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
      <DiscoverUiSide lean={lean} side={1} title="Like" />
    </View>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: 9, height: 48, position: 'absolute', transformOrigin: '50% 140%', width: 34 },
  cards: { alignItems: 'center', flex: 1, height: 52 },
  ghost: { borderColor: color.white, borderWidth: 2, opacity: 0.5 },
  icon: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  row: { alignItems: 'flex-end', flexDirection: 'row', marginTop: 22 },
  solid: { backgroundColor: color.white },
})
