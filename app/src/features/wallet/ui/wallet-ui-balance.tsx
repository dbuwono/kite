import { StyleSheet, Text, View } from 'react-native'

import { color, font } from '@/ui/theme'
import { UiButton } from '@/ui/ui-button'
import { UiMiniKite } from '@/ui/ui-kite'
import { UiQuietButton } from '@/ui/ui-quiet-button'

type Props = { amount: string; matches: number; onAdd: () => void; onWithdraw: () => void }

// Room for the number next to its unit, and how wide a digit is next to its height.
const ROOM = 250
const DIGIT = 0.63

// Past this many kites the row stops being countable at a glance, so one stands for all.
const COUNTABLE = 5

const sizeOf = (amount: string) => Math.min(160, Math.floor(ROOM / (amount.length * DIGIT)))

/** The money you can use now, what it buys, and the one thing to do about it. */
export function WalletUiBalance({ amount, matches, onAdd, onWithdraw }: Props) {
  const size = sizeOf(amount)
  return (
    <View>
      <View style={styles.top}>
        <Text accessibilityRole="header" style={styles.label}>
          Ready to use
        </Text>
        <UiQuietButton label="Withdraw USDC" onPress={onWithdraw} title="Withdraw" />
      </View>
      <View accessibilityLabel={`${amount} USDC`} accessible style={[styles.money, size < 100 && styles.long]}>
        <Text
          maxFontSizeMultiplier={1}
          numberOfLines={1}
          style={[
            styles.amount,
            {
              fontSize: size,
              letterSpacing: size * -0.03,
              lineHeight: Math.round(size * 1.05),
              marginLeft: size * -0.035,
            },
          ]}
        >
          {amount}
        </Text>
        <Text maxFontSizeMultiplier={1.1} style={styles.unit}>
          USDC
        </Text>
      </View>
      <View style={styles.buys}>
        {matches ? (
          <View style={styles.kites}>
            {Array.from({ length: matches > COUNTABLE ? 1 : matches }, (_, index) => (
              <UiMiniKite height={30} key={index} tint={color.red} />
            ))}
          </View>
        ) : null}
        <Text style={styles.line}>
          {matches ? `${matches} more ${matches === 1 ? 'match' : 'matches'}` : 'Add some to meet someone new'}
        </Text>
      </View>
      <UiButton label="Add USDC" onPress={onAdd} title="Add USDC" />
    </View>
  )
}

const styles = StyleSheet.create({
  amount: {
    color: color.ink,
    fontFamily: font.heavy,
    // The tight spacing also trims the last digit, so give it room.
    paddingRight: 6,
  },
  buys: { alignItems: 'center', flexDirection: 'row', gap: 12, marginBottom: 24, minHeight: 32 },
  kites: { flexDirection: 'row', gap: 5 },
  label: { color: color.ink, fontFamily: font.bold, fontSize: 20, letterSpacing: -0.3 },
  long: { marginBottom: 14, marginTop: 16 },
  line: { color: color.muted, flexShrink: 1, fontFamily: font.bold, fontSize: 18, letterSpacing: -0.2 },
  money: { alignItems: 'baseline', flexDirection: 'row', gap: 4, marginBottom: -8, marginTop: 6 },
  top: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', paddingTop: 4 },
  unit: { color: color.ink, fontFamily: font.heavy, fontSize: 32, letterSpacing: -0.8 },
})
