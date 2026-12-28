import { formatUsdc, parseUsdc, typedUsdc } from '@kite/sdk'
import { useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useMatches } from '@/features/match/data-access/match-provider'
import { color, font } from '@/ui/theme'
import { UiButton } from '@/ui/ui-button'
import { useToast } from '@/ui/ui-toast'

// The backend checks the address for real. This only keeps the button off until it looks like one.
const ACCOUNT = /^G[A-Z2-7]{55}$/

/** Sends money from your balance to a wallet of your own, in a sheet over the You tab. */
export function WalletFeatureWithdraw() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const toast = useToast()
  const { book, withdraw } = useMatches()
  const [to, setTo] = useState('')
  const [typed, setTyped] = useState('')
  const [sending, setSending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const open = useRef(true)
  useEffect(
    () => () => {
      open.current = false
    },
    [],
  )
  const amount = parseUsdc(typed)
  const tooMuch = amount !== null && amount > book.balance
  const ready = ACCOUNT.test(to) && amount !== null && amount > 0n && !tooMuch && !sending

  // The sheet stays until the money has moved, so a refusal leaves what was typed in place.
  const send = async () => {
    if (!ready) return
    setSending(true)
    setProblem(null)
    const wrong = await withdraw(to, amount)
    // Swiped away while it was sending: the answer still has to reach the person, wherever they are now.
    if (wrong && !open.current) return toast({ detail: wrong, title: 'About your withdrawal' })
    if (wrong) {
      setSending(false)
      return setProblem(wrong)
    }
    if (open.current) router.dismissTo('/you')
    toast({ detail: `$${formatUsdc(amount)} left your balance`, title: 'Withdrawal sent' })
  }

  const odd = to.length > 0 && !ACCOUNT.test(to)
  const have = formatUsdc(book.balance)
  const note =
    problem ??
    (tooMuch ? `You have $${have}` : odd ? 'An address starts with G and has 56 characters' : `$${have} available`)

  return (
    // The iOS sheet already keeps clear of the bottom of the screen.
    <View style={[styles.sheet, { paddingBottom: Platform.OS === 'ios' ? 0 : insets.bottom + 20 }]}>
      <Text accessibilityRole="header" style={styles.title}>
        Withdraw
      </Text>
      <Text style={styles.detail}>
        Send your balance to a Stellar wallet of your own, not an exchange address. Kite pays the network fee.
      </Text>
      <TextInput
        accessibilityLabel="Stellar address"
        autoCapitalize="characters"
        autoCorrect={false}
        cursorColor={color.red}
        editable={!sending}
        // Two lines, so the whole address can be checked before the money goes.
        multiline
        // Some apps copy invisible marks along with an address.
        onChangeText={(text) => {
          setTo(text.replace(/[\s\u200B-\u200F\u2060]/g, '').toUpperCase())
          setProblem(null)
        }}
        placeholder="Stellar address, starts with G"
        placeholderTextColor={color.hint}
        selectionColor={color.red}
        style={[styles.field, styles.address]}
        submitBehavior="blurAndSubmit"
        value={to}
      />
      <View style={styles.row}>
        <TextInput
          accessibilityLabel="Amount in dollars"
          cursorColor={color.red}
          editable={!sending}
          inputMode="decimal"
          // A comma counts as the decimal mark only where it cannot be a thousands mark.
          onChangeText={(text) => {
            setTyped(text.replace(/,(\d{0,2})$/, '.$1'))
            setProblem(null)
          }}
          placeholder="0.00"
          placeholderTextColor={color.hint}
          selectionColor={color.red}
          style={[styles.field, styles.amount]}
          value={typed}
        />
        <Pressable
          accessibilityLabel="Use all of it"
          accessibilityRole="button"
          disabled={sending}
          hitSlop={8}
          onPress={() => setTyped(typedUsdc(book.balance))}
          style={styles.all}
        >
          <Text style={styles.allText}>Max</Text>
        </Pressable>
      </View>
      <Text accessibilityLiveRegion="polite" style={[styles.have, (problem || tooMuch) && styles.over]}>
        {note}
      </Text>
      <UiButton
        disabled={!ready}
        label={sending ? 'Sending' : 'Withdraw'}
        onPress={send}
        style={styles.send}
        title={sending ? 'Sending…' : 'Withdraw'}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  address: { fontSize: 15, marginTop: 20, minHeight: 72, paddingVertical: 14 },
  all: { bottom: 0, justifyContent: 'center', paddingHorizontal: 18, position: 'absolute', right: 0, top: 0 },
  allText: { color: color.redShade, fontFamily: font.bold, fontSize: 16 },
  amount: { fontFamily: font.number, fontSize: 22, paddingRight: 76 },
  detail: { color: color.muted, fontFamily: font.body, fontSize: 17, marginTop: 4, textAlign: 'center' },
  field: {
    backgroundColor: color.panel,
    borderRadius: 26,
    color: color.ink,
    fontFamily: font.body,
    minHeight: 56,
    paddingHorizontal: 18,
  },
  have: { color: color.muted, fontFamily: font.body, fontSize: 15, marginTop: 8, textAlign: 'center' },
  over: { color: color.redShade },
  row: { marginTop: 10 },
  send: { marginTop: 18 },
  sheet: { paddingHorizontal: 24, paddingTop: 36 },
  title: { color: color.ink, fontFamily: font.heavy, fontSize: 30, letterSpacing: -0.8, textAlign: 'center' },
})
