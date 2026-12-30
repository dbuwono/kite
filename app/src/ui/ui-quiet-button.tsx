import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text } from 'react-native'

import { color, font } from './theme'
import { UiGlass } from './ui-glass'

/** A glass pill for the small, optional things that should not compete with a red button. */
export function UiQuietButton({
  disabled,
  icon,
  label,
  onPress,
  title,
}: {
  disabled?: boolean
  /** Sits before the title. */
  icon?: ReactNode
  label?: string
  onPress: () => void
  title: string
}) {
  return (
    <Pressable
      accessibilityLabel={label ?? title}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={disabled && styles.off}
    >
      {({ pressed }) => (
        <UiGlass interactive pressed={pressed} style={styles.pill}>
          {icon}
          <Text style={styles.title}>{title}</Text>
        </UiGlass>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  off: { opacity: 0.5 },
  pill: {
    alignItems: 'center',
    borderRadius: 24,
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 22,
  },
  title: { color: color.ink, fontFamily: font.bold, fontSize: 17 },
})
