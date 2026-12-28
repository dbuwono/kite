import { Image } from 'expo-image'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import { color, font } from '@/ui/theme'
import { UiGlass } from '@/ui/ui-glass'
import { UiIcon, type IconName } from '@/ui/ui-icon'
import { UiStellar, UiUsdc } from '@/ui/ui-marks'

type Props = {
  amount: string
  onDeposit: () => void
  onWithdraw: () => void
}

// Room for the number beside the picture, and how wide a digit is next to its height.
const ROOM = 210
const DIGIT = 0.63
const CENTS = 0.62

const sizeOf = (text: string) => Math.min(56, Math.floor(ROOM / (text.length * DIGIT)))

export function WalletUiCard({ amount, onDeposit, onWithdraw }: Props) {
  const dollars = `$${amount}`
  const size = sizeOf(dollars)
  const [whole, cents] = dollars.split('.')
  return (
    <View style={styles.wallet}>
      <View style={styles.top}>
        <Text
          accessibilityLabel={`${dollars} available`}
          maxFontSizeMultiplier={1}
          numberOfLines={1}
          // The dollar sign is taller than the digits, so the line leaves room for it.
          style={[styles.amount, { fontSize: size, letterSpacing: size * -0.03, lineHeight: Math.round(size * 1.3) }]}
        >
          {whole}
          <Text style={[styles.cents, { fontSize: size * CENTS }]}>.{cents}</Text>
        </Text>
        <Image
          accessible={false}
          contentFit="contain"
          source={require('@/assets/images/wallet.webp') as number}
          style={styles.art}
        />
      </View>
      <View accessibilityLabel="Held as USDC on Stellar" accessible style={styles.coin}>
        <UiUsdc size={18} />
        <Text style={styles.coinText}>USDC</Text>
        <Text style={styles.coinOn}>on</Text>
        <UiStellar size={15} />
        <Text style={styles.coinText}>Stellar</Text>
      </View>
      <View style={styles.actions}>
        <Action icon="plus" onPress={onDeposit} primary title="Deposit" />
        <Action icon="out" onPress={onWithdraw} title="Withdraw" />
      </View>
    </View>
  )
}

type ActionProps = { icon: IconName; onPress: () => void; primary?: boolean; title: string }

function Action({ icon, onPress, primary, title }: ActionProps) {
  const ink = primary ? color.white : color.ink
  return (
    <Pressable accessibilityLabel={title} accessibilityRole="button" onPress={onPress} style={styles.action}>
      {({ pressed }) => (
        <UiGlass interactive pressed={pressed} style={styles.pill} tint={primary ? color.red : undefined}>
          <UiIcon color={ink} name={icon} size={21} />
          <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={[styles.actionText, { color: ink }]}>
            {title}
          </Text>
        </UiGlass>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  action: { flex: 1 },
  actionText: { fontFamily: font.bold, fontSize: 18, letterSpacing: -0.2 },
  actions: { flexDirection: 'row', gap: 10 },
  amount: { color: color.ink, flex: 1, fontFamily: font.number },
  art: { height: 57, width: 108 },
  cents: { color: color.muted, letterSpacing: 0 },
  pill: {
    alignItems: 'center',
    borderRadius: 26,
    flexDirection: 'row',
    gap: 8,
    height: 52,
    justifyContent: 'center',
    // The icon side is a little tighter, so the pair looks centred.
    paddingRight: 4,
  },
  coin: { alignItems: 'center', flexDirection: 'row', gap: 6, marginTop: -12 },
  coinOn: { color: color.muted, fontFamily: font.body, fontSize: 15 },
  coinText: { color: color.ink, fontFamily: font.bold, fontSize: 15 },
  top: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  wallet: { gap: 18, paddingVertical: 8 },
})
