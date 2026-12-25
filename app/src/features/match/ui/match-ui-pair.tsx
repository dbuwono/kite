import { useEffect } from 'react'
import { StyleSheet, View, type ImageSourcePropType } from 'react-native'
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'

import { color } from '@/ui/theme'
import { UiKite } from '@/ui/ui-kite'
import { UiPhoto } from '@/ui/ui-photo'

import { AT } from './match-ui-timing'

type Photo = { alt: string; blur?: number; focus: { x: number; y: number }; source: ImageSourcePropType }

const AWAY = 420

/** Two photos fly in, bump into each other, and Lilt pops out from between them. */
export function MatchUiPair({ left, right }: { left: Photo; right: Photo }) {
  const enter = useSharedValue(0)
  const bump = useSharedValue(0)
  const pop = useSharedValue(0)
  const ring = useSharedValue(0)
  const drift = useSharedValue(0)

  useEffect(() => {
    enter.set(withDelay(AT.enter, withSpring(1, { damping: 15, mass: 1, stiffness: 130 })))
    bump.set(
      withDelay(
        AT.meet - 120,
        withSequence(withTiming(1, { duration: 120 }), withSpring(0, { damping: 11, mass: 1, stiffness: 220 })),
      ),
    )
    pop.set(withDelay(AT.meet, withSpring(1, { damping: 11, mass: 1, stiffness: 190 })))
    ring.set(withDelay(AT.meet, withTiming(1, { duration: 750, easing: Easing.out(Easing.cubic) })))
    drift.set(
      withDelay(AT.terms, withRepeat(withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.sin) }), -1, true)),
    )
  }, [bump, drift, enter, pop, ring])

  const ringStyle = useAnimatedStyle(() => ({
    opacity: ring.get() === 0 ? 0 : 1 - ring.get(),
    transform: [{ scale: 0.8 + ring.get() * 4 }],
  }))
  const kiteStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: drift.get() * -5 },
      { scale: pop.get() },
      { rotate: `${interpolate(pop.get(), [0, 1], [-120, 0]) + interpolate(drift.get(), [0, 1], [0, 10])}deg` },
    ],
  }))

  return (
    <View style={styles.pair}>
      <Side bump={bump} drift={drift} enter={enter} photo={left} side={-1} />
      <Side bump={bump} drift={drift} enter={enter} photo={right} side={1} />
      <Animated.View style={[styles.center, styles.ring, ringStyle]} />
      <Animated.View style={[styles.center, styles.kite, kiteStyle]}>
        <UiKite size={42} tail={false} />
      </Animated.View>
    </View>
  )
}

type SideProps = {
  bump: SharedValue<number>
  drift: SharedValue<number>
  enter: SharedValue<number>
  photo: Photo
  side: -1 | 1
}

function Side({ bump, drift, enter, photo, side }: SideProps) {
  const rest = side < 0 ? -8 : 7
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: side * (AWAY * (1 - enter.get()) - 16 * bump.get()) },
      { translateY: -60 * (1 - enter.get()) + side * 4 * drift.get() },
      { rotate: `${rest + side * (40 * (1 - enter.get()) - 5 * bump.get())}deg` },
      { scale: 1 + 0.05 * bump.get() },
    ],
  }))
  return (
    <Animated.View style={[styles.photo, side < 0 ? styles.left : styles.right, style]}>
      <UiPhoto alt={photo.alt} blur={photo.blur} focus={photo.focus} source={photo.source} style={styles.fill} />
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  center: { borderRadius: 38, height: 76, left: 132, position: 'absolute', top: 146, width: 76 },
  fill: { borderRadius: 34, height: 250, width: 184 },
  kite: { alignItems: 'center', backgroundColor: color.white, justifyContent: 'center' },
  left: { left: 0, top: 8 },
  pair: { alignSelf: 'center', height: 340, marginTop: 16, width: 340 },
  photo: { position: 'absolute' },
  right: { right: 0, top: 74 },
  ring: { borderColor: color.red, borderWidth: 5 },
})
