import type { ComponentRef, RefObject } from 'react'
import { StyleSheet, Text, TextInput, type TextInputProps, type TextStyle } from 'react-native'
import Animated from 'react-native-reanimated'

import { color } from '@/ui/theme'

type Props = Omit<TextInputProps, 'placeholder' | 'style' | 'value'> & {
  /** Another part of the card is being written, so this one steps back. */
  dim: boolean
  input: RefObject<ComponentRef<typeof TextInput> | null>
  label: string
  /** Whether it lies on the photo. */
  onPhoto: boolean
  placeholder: string
  text: TextStyle
  value: string
  writing: boolean
}

/**
 * Text on the card that you write in place, with only a red cursor to show where you are.
 * A copy of the text gives the size, because iOS is late to widen an input and cuts off the first letters.
 * While there is no text the copy is the placeholder, so the cursor can stand clear of its first letter.
 */
export function ProfileUiField({ dim, input, label, onPhoto, placeholder, text, value, writing, ...rest }: Props) {
  const hint = onPhoto ? styles.hintOnPhoto : styles.hint
  return (
    <Animated.View style={[styles.box, fade, dim && styles.dim]}>
      <Text
        accessibilityElementsHidden
        importantForAccessibility="no"
        maxFontSizeMultiplier={1.2}
        numberOfLines={rest.multiline ? undefined : 1}
        style={[text, value ? styles.size : hint, !value && writing && styles.clear]}
      >
        {value || placeholder}
      </Text>
      <TextInput
        {...rest}
        accessibilityLabel={label}
        cursorColor={color.red}
        maxFontSizeMultiplier={1.2}
        ref={input}
        scrollEnabled={false}
        selectionColor={color.red}
        style={[text, styles.input, !rest.multiline && styles.spare, { color: onPhoto ? color.white : color.ink }]}
        value={value}
      />
    </Animated.View>
  )
}

// Kept out of the style sheet, whose types do not know transitions.
const fade = { transitionDuration: 200, transitionProperty: 'opacity' } as const

const styles = StyleSheet.create({
  box: { flexShrink: 1, justifyContent: 'center' },
  clear: { marginLeft: 7 },
  dim: { opacity: 0.3 },
  hint: { color: color.hint },
  hintOnPhoto: { color: 'rgba(255,255,255,0.65)' },
  input: { bottom: 0, left: 0, margin: 0, position: 'absolute', right: 0, top: 0 },
  size: { opacity: 0 },
  // Room for the next letter, before the copy has grown.
  spare: { padding: 0, right: -48 },
})
