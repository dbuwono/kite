import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native'

import { color, font } from './theme'

type Props = {
  children?: ReactNode
  disabled?: boolean
  height?: number
  label: string
  onPress: () => void
  style?: StyleProp<ViewStyle>
  /** Shows the label as text. Leave it out when the children already say what the button does. */
  title?: string
}

/** A flat red pill, a little darker while pressed. */
export function UiButton({ children, disabled, height = 58, label, onPress, style, title }: Props) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        { backgroundColor: pressed ? color.redPressed : color.red, borderRadius: height / 2, height },
        disabled && styles.disabled,
        style,
      ]}
    >
      {children}
      {title ? (
        <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={styles.title}>
          {title}
        </Text>
      ) : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  disabled: { opacity: 0.55 },
  pill: { alignItems: 'center', justifyContent: 'center' },
  title: { color: color.white, fontFamily: font.bold, fontSize: 19, letterSpacing: -0.2, paddingHorizontal: 20 },
})
