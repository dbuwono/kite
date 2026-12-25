import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { useAnimatedStyle, useReducedMotion, withSpring } from 'react-native-reanimated'

import { color, font } from './theme'
import { UiGlass } from './ui-glass'

type Option<Key extends string> = { key: Key; title: string; value?: string }
type Props<Key extends string> = { onChange: (key: Key) => void; options: Option<Key>[]; value: Key }
type Place = { width: number; x: number }

const INSET = 3
const HEIGHT = 34

const settle = { damping: 26, mass: 1, stiffness: 320 }

/** Two or three views of the same screen, one at a time. */
export function UiSegments<Key extends string>({ onChange, options, value }: Props<Key>) {
  const still = useReducedMotion()
  const [places, setPlaces] = useState<Partial<Record<Key, Place>>>({})
  const place = places[value]
  const x = place?.x ?? 0
  const width = place?.width ?? 0
  const pill = useAnimatedStyle(() => ({
    transform: [{ translateX: still ? x : withSpring(x, settle) }],
    width: still ? width : withSpring(width, settle),
  }))
  return (
    <View accessibilityRole="tablist" style={styles.track}>
      <UiGlass style={[StyleSheet.absoluteFill, styles.round]} />
      {place ? <Animated.View style={[styles.pill, pill]} /> : null}
      {options.map(({ key, title, value: total }) => {
        const selected = key === value
        return (
          <Pressable
            accessibilityLabel={total ? `${title}, ${total} USDC` : title}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            hitSlop={{ bottom: 6, top: 6 }}
            key={key}
            onLayout={({ nativeEvent: { layout } }) =>
              setPlaces((current) => ({ ...current, [key]: { width: layout.width, x: layout.x } }))
            }
            onPress={() => onChange(key)}
            style={styles.option}
          >
            <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={[styles.title, selected && styles.selected]}>
              {title}
            </Text>
            {total ? (
              <Text maxFontSizeMultiplier={1.2} style={[styles.total, selected && styles.selected]}>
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
    flexDirection: 'row',
    gap: 6,
    height: HEIGHT,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  pill: {
    backgroundColor: 'rgba(20,20,20,0.08)',
    borderRadius: HEIGHT / 2,
    height: HEIGHT,
    left: 0,
    position: 'absolute',
    top: INSET,
  },
  round: { borderRadius: HEIGHT / 2 + INSET },
  selected: { color: color.ink },
  title: { color: color.muted, fontFamily: font.bold, fontSize: 15 },
  total: { color: color.muted, fontFamily: font.heavy, fontSize: 15 },
  track: { alignSelf: 'center', flexDirection: 'row', padding: INSET },
})
