import { Image } from 'expo-image'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import { color, font } from '@/ui/theme'
import { UiGlass } from '@/ui/ui-glass'
import { UiIcon, type IconName } from '@/ui/ui-icon'

type Props = {
  amount: string
  held: string
  onDeposit: () => void
  onWithdraw: () => void
  openChats: number
}

// Room for the number beside the picture, and how wide a digit is next to its height.
const ROOM = 210
const DIGIT = 0.63
// The cents next to the dollars.
const CENTS = 0.62

const sizeOf = (text: string) => Math.min(56, Math.floor(ROOM / (text.length * DIGIT)))

/** Your wallet, right on the page: what you can use now, what your open chats hold, and the two ways to move it. */
export function WalletUiCard({ amount, held, onDeposit, onWithdraw, openChats }: Props) {
  const dollars = `$${amount}`
  const size = sizeOf(dollars)
  const [whole, cents] = dollars.split('.')
  return (
    <View style={styles.wallet}>
      <View style={styles.top}>
        <View style={styles.money}>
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
          {openChats ? (
            <Text style={styles.held}>
              ${held} held in {openChats} open {openChats === 1 ? 'chat' : 'chats'}
            </Text>
          ) : null}
        </View>
        <Image
          accessible={false}
          contentFit="contain"
          source={require('@/assets/images/wallet.webp') as number}
          style={styles.art}
        />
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
  // Both share the row equally.
  action: { flex: 1 },
  actionText: { fontFamily: font.bold, fontSize: 18, letterSpacing: -0.2 },
  actions: { flexDirection: 'row', gap: 10 },
  amount: { color: color.ink, fontFamily: font.number },
  art: { height: 72, width: 136 },
  cents: { color: color.muted, letterSpacing: 0 },
  held: { color: color.muted, fontFamily: font.body, fontSize: 16, lineHeight: 21 },
  money: { flex: 1 },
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
  top: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  wallet: { gap: 18, paddingVertical: 8 },
})
