import { StyleSheet, Text } from 'react-native'
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'

import { color, font } from '@/ui/theme'

type Props = {
  big?: boolean
  /** 1 leans right to Like, -1 leans left to Pass. */
  lean: SharedValue<number>
  side: 1 | -1
  title: string
}

/** One way out: its name over a thin curved arrow, which steps forward when the card leans that way. */
export function DiscoverUiSide({ big, lean, side, title }: Props) {
  const step = big ? 12 : 6
  const width = big ? 136 : 97
  const pulled = useAnimatedStyle(() => ({
    transform: [{ translateX: side * Math.max(0, lean.get() * side) * step }],
  }))
  return (
    <Animated.View style={[styles.side, { alignItems: side > 0 ? 'flex-end' : 'flex-start' }, pulled]}>
      <Text maxFontSizeMultiplier={1.2} style={[styles.title, big && styles.big]}>
        {title}
      </Text>
      <Svg height={(width * 36) / 97} style={side < 0 && styles.flip} viewBox="242 686 97 36" width={width}>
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
  big: { fontFamily: font.heavy, fontSize: 36, letterSpacing: -0.9 },
  flip: { transform: [{ scaleX: -1 }] },
  side: { gap: 8 },
  title: { color: color.white, fontFamily: font.bold, fontSize: 19, letterSpacing: -0.2 },
})
