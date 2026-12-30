import { Pressable, StyleSheet, Text, View } from 'react-native'

import { color, font } from '@/ui/theme'

import { SHOWS, type Show } from '../util/profile'

const NAMES: Record<Show, string> = { women: 'Women', men: 'Men', everyone: 'Everyone' }

export function ProfileUiShow({ onChange, show }: { onChange: (show: Show) => void; show: Show }) {
  return (
    <View style={styles.row}>
      <Text maxFontSizeMultiplier={1.2} style={styles.label}>
        Show me
      </Text>
      <View accessibilityLabel="Show me" accessibilityRole="radiogroup" style={styles.track}>
        {SHOWS.map((each) => (
          <Pressable
            accessibilityLabel={NAMES[each]}
            accessibilityRole="radio"
            accessibilityState={{ checked: each === show }}
            key={each}
            onPress={() => onChange(each)}
            style={[styles.option, each === show && styles.chosen]}
          >
            <Text
              maxFontSizeMultiplier={1.2}
              numberOfLines={1}
              style={[styles.name, each === show && styles.chosenName]}
            >
              {NAMES[each]}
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
  label: { color: color.ink, fontFamily: font.bold, fontSize: 17 },
  name: { color: color.muted, fontFamily: font.bold, fontSize: 15 },
  option: {
    alignItems: 'center',
    borderRadius: 22,
    flexGrow: 1,
    height: 44,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  row: { alignItems: 'center', flexDirection: 'row', gap: 12, marginHorizontal: 24, marginTop: 14 },
  track: { backgroundColor: color.panel, borderRadius: 24, flex: 1, flexDirection: 'row', padding: 2 },
})
