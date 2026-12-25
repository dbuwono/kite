import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { useAnimatedStyle, useReducedMotion, withSpring } from 'react-native-reanimated'

import { color, font } from './theme'

type Option<Key extends string> = { key: Key; title: string; value?: string }
type Props<Key extends string> = { onChange: (key: Key) => void; options: Option<Key>[]; value: Key }

const LINE = 3

const settle = { damping: 28, mass: 1, stiffness: 320 }

/** Plain tabs of equal width, with a line under the open one. */
export function UiTabs<Key extends string>({ onChange, options, value }: Props<Key>) {
  const still = useReducedMotion()
  const [width, setWidth] = useState(0)
  const tab = width / options.length
  const x = tab * options.findIndex(({ key }) => key === value)
  const line = useAnimatedStyle(() => ({
    transform: [{ translateX: still ? x : withSpring(x, settle) }],
  }))
  return (
    <View
      accessibilityRole="tablist"
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      style={styles.row}
    >
      {options.map(({ key, title, value: total }) => {
        const selected = key === value
        return (
          <Pressable
            accessibilityLabel={total ? `${title}, ${total} USDC` : title}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            key={key}
            onPress={() => onChange(key)}
            style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
          >
            <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={[styles.title, selected && styles.selected]}>
              {title}
            </Text>
            {total ? (
              <Text maxFontSizeMultiplier={1.2} style={[styles.total, selected && styles.selected]}>
                ({total})
              </Text>
            ) : null}
          </Pressable>
        )
      })}
      {width ? <Animated.View style={[styles.line, { width: tab }, line]} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  // Sits on the thin line under the row.
  line: { backgroundColor: color.ink, bottom: -1, height: LINE, left: 0, position: 'absolute' },
  pressed: { opacity: 0.6 },
  row: { borderBottomColor: color.panelPressed, borderBottomWidth: 1, flexDirection: 'row' },
  selected: { color: color.ink },
  tab: { alignItems: 'center', flex: 1, flexDirection: 'row', gap: 6, height: 46, justifyContent: 'center' },
  title: { color: color.muted, fontFamily: font.bold, fontSize: 17 },
  total: { color: color.muted, fontFamily: font.number, fontSize: 16 },
})
