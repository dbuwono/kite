import { Pressable, StyleSheet, Text, View } from 'react-native'

import { color, font } from './theme'

type Option<Key extends string> = { key: Key; title: string }
type Props<Key extends string> = { onChange: (key: Key) => void; options: Option<Key>[]; value: Key }

/** Two or three views of the same screen, one at a time. */
export function UiSegments<Key extends string>({ onChange, options, value }: Props<Key>) {
  return (
    <View accessibilityRole="tablist" style={styles.track}>
      {options.map(({ key, title }) => {
        const selected = key === value
        return (
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            key={key}
            onPress={() => onChange(key)}
            style={[styles.option, selected && styles.selected]}
          >
            <Text
              maxFontSizeMultiplier={1.2}
              numberOfLines={1}
              style={[styles.title, selected && styles.titleSelected]}
            >
              {title}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  option: { alignItems: 'center', borderRadius: 22, flex: 1, height: 44, justifyContent: 'center' },
  selected: { backgroundColor: color.ink },
  title: { color: color.muted, fontFamily: font.bold, fontSize: 17 },
  titleSelected: { color: color.white },
  track: { backgroundColor: color.panel, borderRadius: 26, flexDirection: 'row', padding: 4 },
})
