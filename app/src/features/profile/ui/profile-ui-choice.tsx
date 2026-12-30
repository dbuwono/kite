import { Pressable, StyleSheet, Text, View } from 'react-native'

import { color, font } from '@/ui/theme'

type Props<T extends string> = {
  label: string
  onChange: (value: T) => void
  options: { name: string; value: T }[]
  value: T | undefined
}

/** One short question about you, with every answer in view. */
export function ProfileUiChoice<T extends string>({ label, onChange, options, value }: Props<T>) {
  return (
    <View style={styles.row}>
      <Text maxFontSizeMultiplier={1.2} style={styles.label}>
        {label}
      </Text>
      <View accessibilityLabel={label} accessibilityRole="radiogroup" style={styles.track}>
        {options.map((each) => (
          <Pressable
            accessibilityLabel={each.name}
            accessibilityRole="radio"
            accessibilityState={{ checked: each.value === value }}
            key={each.value}
            onPress={() => onChange(each.value)}
            style={[styles.option, each.value === value && styles.chosen]}
          >
            <Text
              maxFontSizeMultiplier={1.2}
              numberOfLines={1}
              style={[styles.name, each.value === value && styles.chosenName]}
            >
              {each.name}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  chosen: { backgroundColor: color.ink },
  chosenName: { color: color.white },
  // As wide as the longest question, so the answers line up.
  label: { color: color.ink, fontFamily: font.bold, fontSize: 17, minWidth: 76 },
  name: { color: color.muted, fontFamily: font.bold, fontSize: 15 },
  option: {
    alignItems: 'center',
    borderRadius: 22,
    flexGrow: 1,
    height: 44,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  row: { alignItems: 'center', flexDirection: 'row', gap: 12, marginHorizontal: 24 },
  track: { backgroundColor: color.panel, borderRadius: 24, flex: 1, flexDirection: 'row', padding: 2 },
})
