import { Redirect, useRouter } from 'expo-router'
import { useEffect, useRef } from 'react'
import { Platform, Share, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useAccount } from '@/features/account/account-provider'
import { useMatches } from '@/features/match/data-access/match-provider'
import { usdc } from '@/features/match/util/match-book'
import { color, font } from '@/ui/theme'
import { UiButton } from '@/ui/ui-button'
import { UiStellar, UiUsdc } from '@/ui/ui-marks'
import { UiQr } from '@/ui/ui-qr'
import { UiQuietButton } from '@/ui/ui-quiet-button'

/** The sheet is only as tall as this content. */
export function WalletFeatureDeposit() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const { address } = useAccount()
  const { adding, addTestMoney, real, rule } = useMatches()
  const open = useRef(true)
  useEffect(
    () => () => {
      open.current = false
    },
    [],
  )
  if (!address) return <Redirect href="/you" />

  const share = () => void Share.share({ message: address })
  const gift = `$${usdc(rule.stake * 5n)}`

  return (
    // The iOS sheet already keeps clear of the bottom of the screen.
    <View style={[styles.sheet, { paddingBottom: Platform.OS === 'ios' ? 0 : insets.bottom + 20 }]}>
      <Text accessibilityRole="header" style={styles.title}>
        Add money
      </Text>
      {/* An address without its network invites money sent on the wrong one. */}
      {real === null ? (
        <Text style={styles.detail}>One moment…</Text>
      ) : (
        <>
          <View style={styles.coin}>
            <Text style={styles.detail}>Send</Text>
            <UiUsdc size={22} />
            <Text style={styles.strong}>USDC</Text>
            <Text style={styles.detail}>on</Text>
            <UiStellar size={18} />
            <Text style={styles.strong}>{real ? 'Stellar' : 'Stellar testnet'}</Text>
          </View>
          <Text style={styles.detail}>
            {real ? 'It shows in your balance within seconds.' : 'Test money, for the demo. It is worth nothing.'}
          </Text>
          {real ? (
            <Text style={styles.notice}>The people here are sample people for now. The money is real USDC.</Text>
          ) : null}
          <View style={styles.code}>
            <UiQr label="Your address as a QR code" size={196} value={address} />
          </View>
          <Text accessibilityLabel="Your Stellar address" selectable style={styles.address}>
            {address.slice(0, 28)}
            {'\n'}
            {address.slice(28)}
          </Text>
          {real ? (
            <UiButton label="Share address" onPress={share} style={styles.action} title="Share address" />
          ) : (
            <>
              <UiButton
                disabled={adding}
                label={`Get ${gift} of test money`}
                onPress={() => addTestMoney(() => open.current && router.back())}
                style={styles.action}
                title={adding ? 'Adding…' : `Get ${gift} of test money`}
              />
              <View style={styles.second}>
                <UiQuietButton onPress={share} title="Share address" />
              </View>
            </>
          )}
        </>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  action: { marginTop: 22 },
  address: {
    color: color.ink,
    fontFamily: font.number,
    fontSize: 13,
    letterSpacing: 0.4,
    lineHeight: 20,
    marginTop: 14,
    textAlign: 'center',
  },
  code: { alignSelf: 'center', borderRadius: 24, marginTop: 20, overflow: 'hidden' },
  coin: { alignItems: 'center', alignSelf: 'center', flexDirection: 'row', gap: 6, marginTop: 8 },
  detail: { color: color.muted, fontFamily: font.body, fontSize: 17, lineHeight: 23, textAlign: 'center' },
  notice: {
    color: color.muted,
    fontFamily: font.body,
    fontSize: 14,
    lineHeight: 19,
    marginTop: 6,
    textAlign: 'center',
  },
  second: { marginTop: 10 },
  sheet: { paddingHorizontal: 24, paddingTop: 36 },
  strong: { color: color.ink, fontFamily: font.bold, fontSize: 17 },
  title: { color: color.ink, fontFamily: font.heavy, fontSize: 30, letterSpacing: -0.8, textAlign: 'center' },
})
