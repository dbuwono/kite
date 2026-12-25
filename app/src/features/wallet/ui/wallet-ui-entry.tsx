import { Pressable, StyleSheet, Text, View } from 'react-native'

import { color, font } from '@/ui/theme'
import { UiIcon, type IconName } from '@/ui/ui-icon'

type Props = { amount: string; came: boolean; icon: IconName; last: boolean; onPress?: () => void; title: string }

/** One time your money moved. Green when it came to you. */
export function WalletUiEntry({ amount, came, icon, last, onPress, title }: Props) {
  return (
    <Pressable
      accessibilityLabel={`${title}. ${amount}`}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ disabled: false }}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.icon, came && styles.iconCame]}>
        <UiIcon color={came ? color.green : color.red} name={icon} size={22} />
      </View>
      <View style={[styles.line, !last && styles.divider]}>
        <Text numberOfLines={1} style={styles.title}>
          {title}
        </Text>
        <Text maxFontSizeMultiplier={1.2} style={[styles.amount, came && styles.came]}>
          {amount}
        </Text>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  amount: { color: color.ink, fontFamily: font.number, fontSize: 18, letterSpacing: -0.3 },
  came: { color: color.green },
  divider: { borderBottomColor: color.panelPressed, borderBottomWidth: 1 },
  icon: {
    alignItems: 'center',
    backgroundColor: color.blush,
    borderRadius: 14,
    height: 40,
    justifyContent: 'center',
    width: 44,
  },
  iconCame: { backgroundColor: color.mint },
  line: { alignItems: 'center', flex: 1, flexDirection: 'row', gap: 12, minHeight: 58 },
  pressed: { opacity: 0.6 },
  row: { alignItems: 'center', flexDirection: 'row', gap: 14 },
  title: { color: color.ink, flex: 1, fontFamily: font.body, fontSize: 17 },
})
