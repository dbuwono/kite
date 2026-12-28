import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import { color, font } from '@/ui/theme'
import { UiIcon } from '@/ui/ui-icon'

type Props = {
  amount: string
  came: boolean
  detail: string
  /** Who or what the money moved with: a person's photo, or the coin. */
  face: ReactNode
  last: boolean
  onPress?: () => void
  title: string
}

export const FACE = 46

export function WalletUiEntry({ amount, came, detail, face, last, onPress, title }: Props) {
  return (
    <Pressable
      accessibilityLabel={`${title}. ${detail}. ${amount}`}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ disabled: false }}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View>
        {face}
        <View style={[styles.badge, came && styles.badgeCame]}>
          <UiIcon color={color.white} name={came ? 'down' : 'out'} size={12} />
        </View>
      </View>
      <View style={[styles.line, !last && styles.divider]}>
        <View style={styles.text}>
          <Text numberOfLines={1} style={styles.title}>
            {title}
          </Text>
          <Text numberOfLines={1} style={styles.detail}>
            {detail}
          </Text>
        </View>
        <View style={styles.side}>
          <Text maxFontSizeMultiplier={1.2} style={[styles.amount, came && styles.came]}>
            {amount}
          </Text>
          <Text maxFontSizeMultiplier={1.2} style={styles.coin}>
            USDC
          </Text>
        </View>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  amount: { color: color.ink, fontFamily: font.number, fontSize: 17, letterSpacing: -0.3 },
  badge: {
    alignItems: 'center',
    backgroundColor: color.ink,
    borderColor: color.ground,
    borderRadius: 11,
    borderWidth: 2,
    bottom: -3,
    height: 22,
    justifyContent: 'center',
    position: 'absolute',
    right: -3,
    width: 22,
  },
  badgeCame: { backgroundColor: color.green },
  came: { color: color.green },
  coin: { color: color.muted, fontFamily: font.body, fontSize: 13 },
  detail: { color: color.muted, fontFamily: font.body, fontSize: 14, lineHeight: 19 },
  divider: { borderBottomColor: color.panelPressed, borderBottomWidth: 1 },
  line: { alignItems: 'center', flex: 1, flexDirection: 'row', gap: 12, minHeight: 68 },
  pressed: { opacity: 0.6 },
  row: { alignItems: 'center', flexDirection: 'row', gap: 14 },
  side: { alignItems: 'flex-end' },
  text: { flex: 1 },
  title: { color: color.ink, fontFamily: font.bold, fontSize: 16, lineHeight: 21 },
})
