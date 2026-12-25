import { StyleSheet, Text, View } from 'react-native'
import Animated, { withDelay, withSpring, withTiming } from 'react-native-reanimated'

import { color, font } from '@/ui/theme'

import { AT } from './match-ui-timing'

const jump = (delay: number) => () => {
  'worklet'
  return {
    animations: {
      opacity: withDelay(delay, withTiming(1, { duration: 90 })),
      transform: [
        { translateY: withDelay(delay, withSpring(0, { damping: 12, mass: 1, stiffness: 230 })) },
        { scale: withDelay(delay, withSpring(1, { damping: 12, mass: 1, stiffness: 230 })) },
      ],
    },
    initialValues: { opacity: 0, transform: [{ translateY: 34 }, { scale: 0.5 }] },
  }
}

/** The headline, with its letters jumping up one after another. */
export function MatchUiTitle({ children, still }: { children: string; still: boolean }) {
  return (
    <View accessibilityLabel={children} accessibilityRole="header" accessible style={styles.line}>
      {[...children].map((letter, i) => (
        <Animated.View entering={still ? undefined : jump(AT.title + i * 32)} key={i}>
          <Text maxFontSizeMultiplier={1.1} style={styles.letter}>
            {letter === ' ' ? '\u00A0' : letter}
          </Text>
        </Animated.View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  letter: { color: color.ink, fontFamily: font.heavy, fontSize: 46, letterSpacing: -1.4 },
  line: { flexDirection: 'row', justifyContent: 'center', marginTop: 34 },
})
