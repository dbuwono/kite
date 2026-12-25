import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import { color, font } from '@/ui/theme'

type Props = {
  amount: string
  children: ReactNode
  highlight?: boolean
  last?: boolean
  note: string
  onPress?: () => void
  title: string
}

/** One place your money is, or one way it came back. */
export function WalletUiRow({ amount, children, highlight, last, note, onPress, title }: Props) {
  return (
    <Pressable
      accessibilityLabel={`${title}. ${note}. ${amount} USDC`}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ disabled: false }}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, !last && styles.divider, pressed && styles.pressed]}
    >
      <View style={styles.picture}>{children}</View>
      <View style={styles.text}>
        <Text numberOfLines={1} style={styles.title}>
          {title}
        </Text>
        <Text numberOfLines={1} style={styles.note}>
          {note}
        </Text>
      </View>
      <Text maxFontSizeMultiplier={1.2} style={[styles.amount, highlight && styles.highlight]}>
        {amount}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  amount: { color: color.ink, fontFamily: font.number, fontSize: 30, letterSpacing: -1 },
  divider: { borderBottomColor: color.panelPressed, borderBottomWidth: 1 },
  highlight: { color: color.red },
  note: { color: color.muted, fontFamily: font.body, fontSize: 16, lineHeight: 21 },
  picture: { alignItems: 'center', width: 56 },
  pressed: { opacity: 0.6 },
  row: { alignItems: 'center', flexDirection: 'row', gap: 14, minHeight: 82, paddingVertical: 12 },
  text: { flex: 1 },
  title: { color: color.ink, fontFamily: font.bold, fontSize: 19, lineHeight: 24 },
})
