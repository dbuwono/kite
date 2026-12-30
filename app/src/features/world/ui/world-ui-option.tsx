import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import { color, font } from '@/ui/theme'
import { UiIcon } from '@/ui/ui-icon'

type Props = {
  art: ReactNode
  detail: string
  disabled?: boolean
  /** You are already in this one. */
  here?: boolean
  onPress: () => void
  title: string
  tone: 'demo' | 'real'
}

/** One of the two ways to use Kite. The whole card is the button. */
export function WorldUiOption({ art, detail, disabled, here, onPress, title, tone }: Props) {
  const ink = tone === 'demo' ? color.ink : color.white
  return (
    <Pressable
      accessibilityHint={detail}
      accessibilityLabel={here ? `${title}. You are here` : title}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.card, styles[tone], pressed && styles.pressed, disabled && styles.off]}
    >
      <View style={styles.top}>
        {art}
        {here ? (
          <Text maxFontSizeMultiplier={1.2} style={[styles.here, { color: ink }]}>
            You are here
          </Text>
        ) : (
          <View style={styles.go}>
            <UiIcon color={color.ink} name="next" size={20} />
          </View>
        )}
      </View>
      <View style={styles.words}>
        <Text style={[styles.title, { color: ink }]}>{title}</Text>
        <Text style={[styles.detail, { color: ink }]}>{detail}</Text>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: 32, gap: 18, padding: 20 },
  demo: { backgroundColor: color.gold },
  detail: { fontFamily: font.body, fontSize: 16, lineHeight: 22 },
  go: {
    alignItems: 'center',
    backgroundColor: color.white,
    borderRadius: 20,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  off: { opacity: 0.45 },
  here: { fontFamily: font.bold, fontSize: 15 },
  pressed: { opacity: 0.85 },
  real: { backgroundColor: color.red },
  title: { fontFamily: font.heavy, fontSize: 25, letterSpacing: -0.6, lineHeight: 31 },
  top: { alignItems: 'center', flexDirection: 'row', height: 56, justifyContent: 'space-between' },
  words: { gap: 4 },
})
