import { Pressable, StyleSheet, Text } from 'react-native'

import { color, font } from './theme'
import { UiGlass } from './ui-glass'

/** A glass pill for the small, optional things that should not compete with a red button. */
export function UiQuietButton({ label, onPress, title }: { label?: string; onPress: () => void; title: string }) {
  return (
    <Pressable accessibilityLabel={label ?? title} accessibilityRole="button" onPress={onPress}>
      {({ pressed }) => (
        <UiGlass interactive pressed={pressed} style={styles.pill}>
          <Text style={styles.title}>{title}</Text>
        </UiGlass>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  pill: {
    alignItems: 'center',
    borderRadius: 24,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 22,
  },
  title: { color: color.ink, fontFamily: font.bold, fontSize: 17 },
})
