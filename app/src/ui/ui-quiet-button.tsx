import { Pressable, StyleSheet, Text } from 'react-native'

import { color, font } from './theme'

/** A flat pill for the small, optional things that should not compete with a thick button. */
export function UiQuietButton({ label, onPress, title }: { label?: string; onPress: () => void; title: string }) {
  return (
    <Pressable
      accessibilityLabel={label ?? title}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
    >
      <Text style={styles.title}>{title}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  pill: {
    alignItems: 'center',
    backgroundColor: color.panel,
    borderRadius: 24,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 22,
  },
  pressed: { backgroundColor: color.panelPressed },
  title: { color: color.ink, fontFamily: font.bold, fontSize: 17 },
})
