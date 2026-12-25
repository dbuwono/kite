import { StyleSheet, Text, View } from 'react-native'

import { color, font } from '@/ui/theme'
import { UiButton } from '@/ui/ui-button'
import { UiKite } from '@/ui/ui-kite'

type Props = { amount: string; matches: number; onAdd: () => void; onWithdraw: () => void }

// Room for the number next to Lilt, and how wide a digit is next to its height.
const ROOM = 220
const DIGIT = 0.63

const sizeOf = (amount: string) =>
  amount.length === 1 ? 176 : Math.min(116, Math.floor(ROOM / (amount.length * DIGIT)))

/** Your money and what it buys: the number, with Lilt flying next to it. */
export function WalletUiBalance({ amount, matches, onAdd, onWithdraw }: Props) {
  const size = sizeOf(amount)
  return (
    <View>
      <View style={styles.sky}>
        <View accessibilityLabel={`${amount} USDC`} accessible style={[styles.money, amount.length > 1 && styles.long]}>
          <Text
            maxFontSizeMultiplier={1}
            numberOfLines={1}
            style={[
              styles.amount,
              { fontSize: size, letterSpacing: size * -0.03, lineHeight: Math.round(size * 1.05) },
            ]}
          >
            {amount}
          </Text>
          <Text
            maxFontSizeMultiplier={1.1}
            style={[styles.unit, amount.length === 1 ? styles.unitBeside : { marginTop: size * -0.12 }]}
          >
            USDC
          </Text>
        </View>
        <View style={styles.kite}>
          <UiKite size={128} />
        </View>
      </View>
      <Text style={styles.line}>
        {matches ? `Enough for ${matches} more ${matches === 1 ? 'match' : 'matches'}` : 'Add some to meet someone new'}
      </Text>
      <View style={styles.actions}>
        <UiButton height={56} label="Add USDC" onPress={onAdd} style={styles.action} title="Add" />
        <UiButton
          height={56}
          label="Withdraw USDC"
          onPress={onWithdraw}
          style={styles.action}
          title="Withdraw"
          tone="plain"
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  action: { flex: 1 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 20 },
  amount: {
    color: color.ink,
    fontFamily: font.heavy,
    // The tight spacing also trims the last digit, so give it room.
    paddingRight: 8,
  },
  long: { flexDirection: 'column', gap: 0, justifyContent: 'center' },
  kite: { paddingTop: 14, transform: [{ rotate: '6deg' }] },
  line: { color: color.ink, fontFamily: font.bold, fontSize: 20, letterSpacing: -0.3 },
  money: { flex: 1, flexDirection: 'row', gap: 4 },
  sky: { flexDirection: 'row', marginBottom: -14, minHeight: 184 },
  unit: { color: color.ink, fontFamily: font.heavy, fontSize: 28, letterSpacing: -0.6 },
  unitBeside: { marginTop: 30 },
})
