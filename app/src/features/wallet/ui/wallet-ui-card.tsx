import { Image } from 'expo-image'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg'

import { color, font } from '@/ui/theme'
import { UiGlass } from '@/ui/ui-glass'
import { UiIcon, type IconName } from '@/ui/ui-icon'
import { UiKite } from '@/ui/ui-kite'
import { UiStellarMark } from '@/ui/ui-stellar-mark'

type Props = {
  address: string
  amount: string
  held: string
  onCopy: () => void
  onDeposit: () => void
  onWithdraw: () => void
  openChats: number
}

// Room for the number beside the picture, and how wide a digit is next to its height.
const ROOM = 184
const DIGIT = 0.63
// The cents next to the dollars.
const CENTS = 0.62

const sizeOf = (text: string) => Math.min(48, Math.floor(ROOM / (text.length * DIGIT)))

/** Your wallet: what you can use now, what your open chats hold, and the two ways to move it. */
export function WalletUiCard({ address, amount, held, onCopy, onDeposit, onWithdraw, openChats }: Props) {
  const dollars = `$${amount}`
  const size = sizeOf(dollars)
  const [whole, cents] = dollars.split('.')
  return (
    <View style={styles.card}>
      {/* The box lets the glow reach the edges, past the padding of the card. */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg height="100%" width="100%">
          <Defs>
            <RadialGradient cx="0.86" cy="0.2" id="glow" r="0.62">
              <Stop offset="0" stopColor={color.red} stopOpacity={0.72} />
              <Stop offset="0.5" stopColor={color.red} stopOpacity={0.26} />
              <Stop offset="1" stopColor={color.red} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect fill="url(#glow)" height="100%" width="100%" />
        </Svg>
      </View>

      <View style={styles.top}>
        <UiStellarMark color={color.white} size={25} />
        <Text maxFontSizeMultiplier={1.2} style={styles.network}>
          Stellar
        </Text>
        <Pressable
          accessibilityLabel="Copy your address"
          accessibilityRole="button"
          hitSlop={12}
          onPress={onCopy}
          style={({ pressed }) => [styles.address, pressed && styles.pressed]}
        >
          <Text maxFontSizeMultiplier={1.2} style={styles.addressText}>
            {address}
          </Text>
          <UiIcon color={color.white} name="copy" size={20} />
        </Pressable>
      </View>

      <View style={styles.middle}>
        <Text maxFontSizeMultiplier={1.2} style={styles.label}>
          Available
        </Text>
        <Text
          accessibilityLabel={`${dollars} available`}
          maxFontSizeMultiplier={1}
          numberOfLines={1}
          style={[styles.amount, { fontSize: size, letterSpacing: size * -0.03 }]}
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

      <View accessible>
        <UiGlass dark style={styles.held}>
          <UiKite size={26} />
          <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={styles.heldText}>
            Held in {openChats} open {openChats === 1 ? 'chat' : 'chats'}
          </Text>
          <Text maxFontSizeMultiplier={1.2} style={styles.heldAmount}>
            ${held}
          </Text>
        </UiGlass>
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
  return (
    <Pressable accessibilityLabel={title} accessibilityRole="button" onPress={onPress} style={styles.action}>
      {({ pressed }) => (
        <UiGlass dark interactive pressed={pressed} style={styles.pill} tint={primary ? color.red : undefined}>
          <UiIcon color={color.white} name={icon} size={21} />
          <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={styles.actionText}>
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
  actionText: { color: color.white, fontFamily: font.bold, fontSize: 18, letterSpacing: -0.2 },
  actions: { flexDirection: 'row', gap: 10 },
  address: { alignItems: 'center', flexDirection: 'row', gap: 8, marginLeft: 'auto' },
  addressText: { color: color.white, fontFamily: font.number, fontSize: 14, letterSpacing: -0.2 },
  // The dollar sign is taller than the digits, so the line leaves room for it.
  amount: { color: color.white, fontFamily: font.number, lineHeight: 64 },
  art: { height: 72, position: 'absolute', right: -2, top: 22, width: 136 },
  card: { backgroundColor: color.ink, borderRadius: 32, gap: 16, overflow: 'hidden', padding: 18 },
  cents: { color: color.onInkMuted, letterSpacing: 0 },
  held: {
    alignItems: 'center',
    borderRadius: 24,
    flexDirection: 'row',
    gap: 10,
    height: 48,
    paddingHorizontal: 16,
  },
  heldAmount: { color: color.white, fontFamily: font.number, fontSize: 18 },
  heldText: { color: color.white, flex: 1, fontFamily: font.body, fontSize: 16 },
  label: { color: color.onInkMuted, fontFamily: font.body, fontSize: 16, lineHeight: 20 },
  middle: { height: 98, justifyContent: 'center', paddingLeft: 2 },
  network: { color: color.white, fontFamily: font.bold, fontSize: 18 },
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
  pressed: { opacity: 0.7 },
  top: { alignItems: 'center', flexDirection: 'row', gap: 9, minHeight: 28 },
})
