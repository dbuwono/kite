import { StyleSheet, Text, View } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'

import { color, font } from './theme'

type Props = {
  detail: string
  /** The room it has to stay inside. */
  room: number
  title: string
  /** The point it speaks from, inside that room. */
  x: number
  y: number
}

const WIDTH = 252
const TIP = 16
const CORNER = 22

/** A small bubble under a thing on the screen that says more about it. Touches go through it. */
export function UiTooltip({ detail, room, title, x, y }: Props) {
  const width = Math.min(WIDTH, room)
  const left = Math.min(Math.max(0, x - width / 2), room - width)
  // The tip stays off the round corners.
  const tip = Math.min(Math.max(CORNER, x - left), width - CORNER)
  return (
    <Animated.View
      accessibilityElementsHidden
      entering={FadeIn.duration(180)}
      exiting={FadeOut.duration(140)}
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[styles.place, { left, top: y, width }]}
    >
      <View style={[styles.tip, { left: tip - TIP / 2 }]} />
      <View style={styles.bubble}>
        <Text maxFontSizeMultiplier={1.4} style={styles.title}>
          {title}
        </Text>
        <Text maxFontSizeMultiplier={1.4} style={styles.detail}>
          {detail}
        </Text>
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  // The colour of the kite, a little darker so white text is easy to read. No message has it.
  bubble: {
    backgroundColor: color.redPressed,
    borderRadius: CORNER,
    gap: 2,
    paddingHorizontal: 18,
    paddingVertical: 13,
  },
  detail: { color: color.white, fontFamily: font.body, fontSize: 15, lineHeight: 20, textAlign: 'center' },
  place: { paddingTop: TIP / 2, position: 'absolute' },
  tip: {
    backgroundColor: color.redPressed,
    borderRadius: 3,
    height: TIP,
    position: 'absolute',
    top: 2,
    transform: [{ rotate: '45deg' }],
    width: TIP,
  },
  title: { color: color.white, fontFamily: font.bold, fontSize: 17, lineHeight: 22, textAlign: 'center' },
})
