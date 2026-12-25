import { Pressable, StyleSheet, Text } from 'react-native'
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useDerivedValue, type SharedValue } from 'react-native-reanimated'

import { color, font } from '@/ui/theme'

import { DiscoverUiSide } from './discover-ui-side'

/** How far the card leans while it shows how to swipe. */
export const LEAN = 44

/** Lies on the first card you ever see and says what each side means, until you touch it. */
export function DiscoverUiIntro({ onClose, x }: { onClose: () => void; x: SharedValue<number> }) {
  const lean = useDerivedValue(() => x.get() / LEAN)
  // The words follow the card halfway, so neither its edge nor the edge of the screen cuts them off.
  const steady = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() * -0.45 }] }))
  return (
    <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut.duration(200)} style={StyleSheet.absoluteFill}>
      <Pressable accessible={false} onPress={onClose} style={styles.veil}>
        <Animated.View style={[styles.sides, steady]}>
          <DiscoverUiSide big lean={lean} side={-1} title="Pass" />
          <DiscoverUiSide big lean={lean} side={1} title="Like" />
        </Animated.View>
        <Text maxFontSizeMultiplier={1.2} style={styles.say}>
          Swipe the card
        </Text>
      </Pressable>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  say: {
    // Clear of the toast that greets you.
    bottom: 104,
    color: color.white,
    fontFamily: font.bold,
    fontSize: 21,
    left: 24,
    letterSpacing: -0.2,
    position: 'absolute',
    right: 24,
    textAlign: 'center',
  },
  sides: { flexDirection: 'row', justifyContent: 'space-between' },
  veil: { backgroundColor: 'rgba(20,20,20,0.6)', flex: 1, justifyContent: 'center', paddingHorizontal: 24 },
})
