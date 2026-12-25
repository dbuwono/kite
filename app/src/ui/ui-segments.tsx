import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { useAnimatedStyle, useReducedMotion, withSpring } from 'react-native-reanimated'

import { color, font } from './theme'

type Option<Key extends string> = { key: Key; title: string; value?: string }
type Props<Key extends string> = { onChange: (key: Key) => void; options: Option<Key>[]; value: Key }

const INSET = 4

/** Two or three views of the same screen, one at a time. Each can show the number it adds up to. */
export function UiSegments<Key extends string>({ onChange, options, value }: Props<Key>) {
  const still = useReducedMotion()
  const [width, setWidth] = useState(0)
  const step = (width - INSET * 2) / options.length
  const x = step * options.findIndex(({ key }) => key === value)
  const pill = useAnimatedStyle(() => ({
    transform: [{ translateX: still ? x : withSpring(x, { damping: 26, mass: 1, stiffness: 320 }) }],
  }))
  return (
    <View
      accessibilityRole="tablist"
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      style={styles.track}
    >
      {width ? <Animated.View style={[styles.pill, { width: step }, pill]} /> : null}
      {options.map(({ key, title, value: total }) => {
        const selected = key === value
        return (
          <Pressable
            accessibilityLabel={total ? `${title}, ${total} USDC` : title}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            key={key}
            onPress={() => onChange(key)}
            style={styles.option}
          >
            <Text
              maxFontSizeMultiplier={1.2}
              numberOfLines={1}
              style={[styles.title, selected && styles.titleSelected]}
            >
              {title}
            </Text>
            {total ? (
              <Text maxFontSizeMultiplier={1.2} style={[styles.total, selected && styles.titleSelected]}>
                {total}
              </Text>
            ) : null}
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  option: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 7,
    height: 48,
    justifyContent: 'center',
  },
  pill: {
    backgroundColor: color.ink,
    borderRadius: 24,
    bottom: INSET,
    left: INSET,
    position: 'absolute',
    top: INSET,
  },
  title: { color: color.muted, flexShrink: 1, fontFamily: font.bold, fontSize: 17 },
  titleSelected: { color: color.white },
  total: { color: color.ink, fontFamily: font.heavy, fontSize: 17 },
  track: { backgroundColor: color.panel, borderRadius: 28, flexDirection: 'row', padding: INSET },
})
