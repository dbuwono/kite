import { StyleSheet, Text, View } from 'react-native'

import { color, font } from '@/ui/theme'
import { UiButton } from '@/ui/ui-button'
import { UiIcon, type IconName } from '@/ui/ui-icon'

type Props = { amount: string; each: string; matches: number; onAdd: () => void; onWithdraw: () => void }

// Room for the number next to its unit, and how wide a digit is next to its height.
const ROOM = 230
const DIGIT = 0.63

const sizeOf = (amount: string) => Math.min(132, Math.floor(ROOM / (amount.length * DIGIT)))

/** The money you can use now, what it buys, and the two ways to move it. */
export function WalletUiBalance({ amount, each, matches, onAdd, onWithdraw }: Props) {
  const size = sizeOf(amount)
  return (
    <View style={styles.box}>
      <Text accessibilityRole="header" style={styles.label}>
        Ready to use
      </Text>
      <View accessibilityLabel={`${amount} USDC`} accessible style={[styles.money, size < 100 && styles.long]}>
        <Text
          maxFontSizeMultiplier={1}
          numberOfLines={1}
          style={[styles.amount, { fontSize: size, letterSpacing: size * -0.03, lineHeight: Math.round(size * 1.05) }]}
        >
          {amount}
        </Text>
        <Text maxFontSizeMultiplier={1} style={[styles.unit, { fontSize: Math.max(26, size * 0.32) }]}>
          USDC
        </Text>
      </View>
      <Text style={styles.line}>
        {matches
          ? `Enough for ${matches} ${matches === 1 ? 'match' : 'matches'} at ${each} each`
          : `A match takes ${each}. Add some to meet someone new.`}
      </Text>
      <View style={styles.actions}>
        <Action icon="plus" onPress={onAdd} title="Add" />
        <Action icon="up" onPress={onWithdraw} title="Withdraw" tone="plain" />
      </View>
    </View>
  )
}

type ActionProps = { icon: IconName; onPress: () => void; title: string; tone?: 'plain' }

function Action({ icon, onPress, title, tone }: ActionProps) {
  return (
    <View style={styles.action}>
      <UiButton height={68} label={`${title} USDC`} onPress={onPress} round tone={tone}>
        <UiIcon color={tone ? color.ink : color.white} name={icon} size={30} />
      </UiButton>
      <Text
        accessibilityElementsHidden
        importantForAccessibility="no"
        maxFontSizeMultiplier={1.2}
        numberOfLines={1}
        style={styles.actionTitle}
      >
        {title}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  // Both columns are as wide as the longer word, so the two circles sit evenly around the middle.
  action: { alignItems: 'center', gap: 8, width: 112 },
  actionTitle: { color: color.ink, fontFamily: font.bold, fontSize: 17 },
  actions: { flexDirection: 'row', marginTop: 24 },
  amount: {
    color: color.ink,
    fontFamily: font.heavy,
    // The tight spacing also trims the last digit, so give it room.
    paddingRight: 6,
  },
  box: { alignItems: 'center', paddingTop: 12 },
  label: { color: color.muted, fontFamily: font.bold, fontSize: 19, letterSpacing: -0.2 },
  line: { color: color.muted, fontFamily: font.body, fontSize: 18, lineHeight: 24, textAlign: 'center' },
  long: { marginBottom: 8, marginTop: 10 },
  money: { alignItems: 'baseline', flexDirection: 'row', gap: 2, marginBottom: -4 },
  unit: { color: color.ink, fontFamily: font.heavy, letterSpacing: -1 },
})
