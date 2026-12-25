import { Image } from 'expo-image'
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native'

import { color, font } from '@/ui/theme'
import { UiGlassButton } from '@/ui/ui-glass-button'

type Props = { amount: string; each: string; matches: number; onDeposit: () => void; onWithdraw: () => void }

// Room for the number next to its unit, and how wide a digit is next to its height.
const ROOM = 230
const DIGIT = 0.63

const sizeOf = (amount: string) => Math.min(132, Math.floor(ROOM / (amount.length * DIGIT)))

/** The money you can use now, what it buys, and the two ways to move it. */
export function WalletUiBalance({ amount, each, matches, onDeposit, onWithdraw }: Props) {
  const { width } = useWindowDimensions()
  const size = sizeOf(amount)
  return (
    <View style={styles.box}>
      <Image
        accessible={false}
        source={require('@/assets/images/wallet.webp') as number}
        style={[styles.art, { marginBottom: width * -0.045, width }]}
      />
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
          : `A match takes ${each}. Deposit some to meet someone new.`}
      </Text>
      <View style={styles.actions}>
        <UiGlassButton icon="plus" label="Deposit USDC" onPress={onDeposit} title="Deposit" />
        <UiGlassButton icon="up" label="Withdraw USDC" onPress={onWithdraw} title="Withdraw" tone="plain" />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 10, marginTop: 22, maxWidth: 326, width: '100%' },
  amount: {
    color: color.ink,
    fontFamily: font.heavy,
    // The tight spacing also trims the last digit, so give it room.
    paddingRight: 6,
  },
  // Runs from edge to edge. Its top is empty, so it reaches up to the clock.
  art: { aspectRatio: 2, marginTop: -20 },
  box: { alignItems: 'center' },
  label: { color: color.muted, fontFamily: font.bold, fontSize: 19, letterSpacing: -0.2 },
  line: { color: color.muted, fontFamily: font.body, fontSize: 18, lineHeight: 24, textAlign: 'center' },
  long: { marginBottom: 8, marginTop: 10 },
  money: { alignItems: 'baseline', flexDirection: 'row', gap: 2, marginBottom: -12 },
  unit: { color: color.ink, fontFamily: font.heavy, letterSpacing: -1 },
})
