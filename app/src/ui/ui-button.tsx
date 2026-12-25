import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'

import { color, font } from './theme'

const DEPTH = 6

type Props = {
  children?: ReactNode
  disabled?: boolean
  height?: number
  label: string
  onPress: () => void
  round?: boolean
  style?: StyleProp<ViewStyle>
  /** Shows the label as text. Leave it out when the children already say what the button does. */
  title?: string
  tone?: 'primary' | 'plain'
}

/** A thick button: the face sits on a darker edge and sinks into it while pressed. */
export function UiButton({
  children,
  disabled,
  height = 62,
  label,
  onPress,
  round,
  style,
  title,
  tone = 'primary',
}: Props) {
  const primary = tone === 'primary'
  const radius = round ? height / 2 : Math.round(height * 0.35)
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      hitSlop={4}
      onPress={onPress}
      style={[{ height: height + DEPTH }, round && { width: height }, disabled && styles.disabled, style]}
    >
      {({ pressed }) => (
        <View
          style={{
            backgroundColor: primary ? color.redShade : color.panelShade,
            borderRadius: radius,
            marginTop: pressed ? DEPTH - 1 : 0,
            paddingBottom: pressed ? 1 : DEPTH,
          }}
        >
          <View
            style={[
              styles.face,
              { backgroundColor: primary ? color.red : color.panel, borderRadius: radius, height },
              !!title && { paddingHorizontal: height * 0.36 },
            ]}
          >
            {children}
            {title ? (
              <Text
                maxFontSizeMultiplier={1.2}
                numberOfLines={1}
                style={[styles.title, { color: primary ? color.white : color.ink, fontSize: height > 56 ? 22 : 18 }]}
              >
                {title}
              </Text>
            ) : null}
          </View>
        </View>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  disabled: { opacity: 0.55 },
  face: { alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: font.heavy, letterSpacing: -0.3 },
})
