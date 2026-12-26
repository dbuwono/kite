import { useEffect, type ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'

import { color, font } from '@/ui/theme'
import { UiIcon } from '@/ui/ui-icon'
import { UiMiniKite } from '@/ui/ui-kite'

import { AT } from './match-ui-timing'

const SECONDS = 2.6
const GRAVITY = 620
const DRAG = 1.5

type Piece = { delay: number; look: number; scale: number; spin: number; vx: number; vy: number }

/** Spread by hand-picked steps rather than chance, so every match gets the same full burst. */
const PIECES: Piece[] = Array.from({ length: 30 }, (_, i) => {
  const angle = -Math.PI / 2 + (((i * 7) % 30) / 29 - 0.5) * Math.PI * 1.25
  const speed = 430 + ((i * 11) % 7) * 75
  return {
    delay: ((i * 5) % 4) * 0.03,
    look: i % 6,
    scale: 0.75 + ((i * 3) % 5) * 0.14,
    spin: (i % 2 ? 1 : -1) * (120 + ((i * 13) % 5) * 70),
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
  }
})

const LOOKS: ReactNode[] = [
  <UiMiniKite key="red" tint={color.red} />,
  <UiIcon color={color.red} key="heart" name="heart" />,
  <View
    key="coin"
    style={{
      alignItems: 'center',
      backgroundColor: color.gold,
      borderRadius: 13,
      height: 26,
      justifyContent: 'center',
      width: 26,
    }}
  >
    <Text allowFontScaling={false} style={{ color: color.ink, fontFamily: font.heavy, fontSize: 15 }}>
      $
    </Text>
  </View>,
  <UiMiniKite key="ink" tint={color.ink} />,
  <View key="dot" style={{ backgroundColor: color.red, borderRadius: 6, height: 12, width: 12 }} />,
  <UiMiniKite key="gold" tint={color.gold} />,
]

/** Kites, hearts and coins thrown up from `top` once, then gone. */
export function MatchUiBurst({ top }: { top: number }) {
  const time = useSharedValue(0)
  useEffect(() => {
    time.set(withDelay(AT.meet, withTiming(SECONDS, { duration: SECONDS * 1000, easing: Easing.linear })))
  }, [time])
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
    >
      <View style={[styles.origin, { top }]}>
        {PIECES.map((piece, i) => (
          <Flying key={i} piece={piece} time={time} />
        ))}
      </View>
    </View>
  )
}

function Flying({ piece, time }: { piece: Piece; time: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const t = Math.max(0, time.get() - piece.delay)
    const slowed = (1 - Math.exp(-DRAG * t)) / DRAG
    return {
      opacity: t === 0 ? 0 : interpolate(t, [0, 0.05, 1.7, 2.4], [0, 1, 1, 0], 'clamp'),
      transform: [
        { translateX: piece.vx * slowed },
        { translateY: piece.vy * slowed + 0.5 * GRAVITY * t * t * 0.55 },
        { rotate: `${piece.spin * t}deg` },
        { scale: piece.scale * interpolate(t, [0, 0.18], [0.2, 1], 'clamp') },
      ],
    }
  })
  return <Animated.View style={[styles.piece, style]}>{LOOKS[piece.look]}</Animated.View>
}

const styles = StyleSheet.create({
  origin: { left: '50%', position: 'absolute' },
  piece: {
    alignItems: 'center',
    height: 40,
    justifyContent: 'center',
    left: -20,
    position: 'absolute',
    top: -20,
    width: 40,
  },
})
