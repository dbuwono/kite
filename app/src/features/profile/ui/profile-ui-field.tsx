import { useState, type ComponentRef, type RefObject } from 'react'
import { StyleSheet, Text, TextInput, View, type TextInputProps, type TextStyle } from 'react-native'

import { color } from '@/ui/theme'
import { UiGlass } from '@/ui/ui-glass'

type Props = Omit<TextInputProps, 'style'> & {
  input: RefObject<ComponentRef<typeof TextInput> | null>
  label: string
  /** Whether it lies on the photo. */
  onPhoto: boolean
  text: TextStyle
}

/**
 * Text on the card that you write in place. Glass appears behind it while you do.
 * A hidden copy of the text gives the size, because iOS is late to widen an input and cuts off the first letters.
 */
export function ProfileUiField({ input, label, onPhoto, text, ...rest }: Props) {
  const [writing, setWriting] = useState(false)
  return (
    <View style={styles.box}>
      {writing ? <UiGlass dark={onPhoto} style={styles.glass} /> : null}
      <Text
        accessibilityElementsHidden
        importantForAccessibility="no"
        maxFontSizeMultiplier={1.2}
        numberOfLines={rest.multiline ? undefined : 1}
        style={[text, styles.size]}
      >
        {rest.value || rest.placeholder}
      </Text>
      <TextInput
        {...rest}
        accessibilityLabel={label}
        maxFontSizeMultiplier={1.2}
        onBlur={() => setWriting(false)}
        onFocus={() => setWriting(true)}
        placeholderTextColor={onPhoto ? 'rgba(255,255,255,0.65)' : color.muted}
        ref={input}
        selectionColor={onPhoto ? color.white : color.red}
        scrollEnabled={false}
        style={[text, styles.input, !rest.multiline && styles.spare, { color: onPhoto ? color.white : color.ink }]}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { flexShrink: 1, justifyContent: 'center', marginHorizontal: -12, paddingHorizontal: 12 },
  glass: { ...StyleSheet.absoluteFill, borderRadius: 24 },
  input: { bottom: 0, left: 12, margin: 0, position: 'absolute', right: 12, top: 0 },
  size: { opacity: 0 },
  // Room for the next letter, before the hidden copy has grown.
  spare: { padding: 0, right: -48 },
})
