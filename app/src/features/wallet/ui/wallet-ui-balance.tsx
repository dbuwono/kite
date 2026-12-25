import { Image } from 'expo-image'
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native'

import { color, font } from '@/ui/theme'
import { UiGlassButton } from '@/ui/ui-glass-button'

type Props = { amount: string; each: string; matches: number; onDeposit: () => void; onWithdraw: () => void }

// Room for the number, and how wide a digit is next to its height.
const ROOM = 326
const DIGIT = 0.63

const sizeOf = (text: string) => Math.min(80, Math.floor(ROOM / (text.length * DIGIT)))

/** The money you can use now, what it buys, and the two ways to move it. */
export function WalletUiBalance({ amount, each, matches, onDeposit, onWithdraw }: Props) {
  const { width } = useWindowDimensions()
  const dollars = `$${amount}`
  const size = sizeOf(dollars)
  return (
    <View style={styles.box}>
      <Image
        accessible={false}
        source={require('@/assets/images/wallet.webp') as number}
        style={[styles.art, { marginBottom: width * -0.045, width }]}
      />
      <Text
        accessibilityLabel={`${dollars} ready to use`}
        accessibilityRole="header"
        maxFontSizeMultiplier={1}
        numberOfLines={1}
        style={[styles.amount, { fontSize: size, letterSpacing: size * -0.03, lineHeight: Math.round(size * 1.3) }]}
      >
        {dollars}
      </Text>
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
    fontFamily: font.number,
    marginBottom: -7,
    marginTop: 1,
    // The dollar sign is taller than the digits, so the line is too. The margins take that back.
    // The tight spacing also trims the last digit, so give it room.
    paddingRight: 6,
  },
  // Runs from edge to edge. Its top is empty, so it reaches up to the clock.
  art: { aspectRatio: 2, marginTop: -20 },
  box: { alignItems: 'center' },
  line: { color: color.muted, fontFamily: font.body, fontSize: 18, lineHeight: 24, textAlign: 'center' },
})
