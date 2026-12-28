import { Pressable, StyleSheet, Text } from 'react-native'

import { color, font } from './theme'

/** For the way out of something. */
export function UiTextButton({ label, onPress, title }: { label?: string; onPress: () => void; title: string }) {
  return (
    <Pressable
      accessibilityLabel={label ?? title}
      accessibilityRole="button"
      hitSlop={{ left: 12, right: 12 }}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Text style={styles.title}>{title}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: { justifyContent: 'center', minHeight: 46 },
  pressed: { opacity: 0.5 },
  title: { color: color.redShade, fontFamily: font.bold, fontSize: 18 },
})
