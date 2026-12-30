import { formatUsdc } from '@kite/sdk'
import { useRouter } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { useState } from 'react'
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { plainWords } from '@/features/chain/words'
import { forgetMatches } from '@/features/match/data-access/match-store'
import { useMatches } from '@/features/match/data-access/match-provider'
import { useAccount } from '@/features/account/account-provider'
import { chatWith, YOU } from '@/features/match/util/match-book'
import { personOf } from '@/features/people/people'
import { useProfile } from '@/features/profile/data-access/profile-provider'
import { color, font, screenTitle } from '@/ui/theme'
import { UiStellar, UiUsdc } from '@/ui/ui-marks'
import { UiAvatar } from '@/ui/ui-photo'
import { UiQuietButton } from '@/ui/ui-quiet-button'
import { UiTextButton } from '@/ui/ui-text-button'
import { UiStatusCover } from '@/ui/ui-status-cover'
import { useTabBarInset } from '@/ui/use-tab-bar-inset'

import { WalletUiBlind } from './ui/wallet-ui-blind'
import { WalletUiCard } from './ui/wallet-ui-card'
import { FACE, WalletUiEntry } from './ui/wallet-ui-entry'
import { WalletUiProfile } from './ui/wallet-ui-profile'
import { entryDetail, entryTitle, explorerPage, signed } from './util/history-copy'

export function WalletFeatureYou() {
  const insets = useSafeAreaInsets()
  const tabBar = useTabBarInset()
  const router = useRouter()
  const { blind, blurOf, book, real, setBlind } = useMatches()
  const { address, logout, remove } = useAccount()
  const { forget } = useProfile()
  const [deleting, setDeleting] = useState(false)

  const deleteAccount = async () => {
    setDeleting(true)
    try {
      await remove()
    } catch (e) {
      setDeleting(false)
      return Alert.alert('Your account was not deleted', plainWords(e))
    }
    // Only now: while signed in, the chats would be saved again and an empty card would ask for a new one.
    if (address) forgetMatches(address)
    forget()
  }
  const askToDelete = () =>
    Alert.alert(
      'Delete your account?',
      'Your sign-in, your wallet, your card and your chats are gone for good. Withdraw your money first.',
      [
        { style: 'cancel', text: 'Keep it' },
        { onPress: () => void deleteAccount(), style: 'destructive', text: 'Delete' },
      ],
    )

  // The chat sends a stake you won on to its own page.
  const open = (personId: string) => router.push({ pathname: '/chat/[id]', params: { id: personId } })

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: tabBar + 16, paddingTop: insets.top + 8 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text accessibilityRole="header" style={[screenTitle, styles.title]}>
          You
        </Text>
        <WalletUiProfile onEdit={() => router.push('/card')} record={book.record} />
        <WalletUiCard
          amount={formatUsdc(book.balance)}
          onDeposit={() => router.push('/deposit')}
          onWithdraw={() => router.push('/withdraw')}
        />
        <WalletUiBlind on={blind} onChange={setBlind} />
        {book.history.length ? (
          <View style={styles.history}>
            <View style={styles.headingRow}>
              <Text accessibilityRole="header" style={styles.heading}>
                Activity
              </Text>
              {address && real !== null ? (
                <UiQuietButton
                  onPress={() => void WebBrowser.openBrowserAsync(explorerPage(address, real)).catch(() => null)}
                  title="View on Stellar"
                />
              ) : null}
            </View>
            {book.history.map((entry, index) => {
              const personId = 'personId' in entry ? entry.personId : undefined
              const name = (personId && personOf(personId)?.name) || 'someone'
              const match = personId ? chatWith(book, personId)?.match : undefined
              const lost = match?.state === 'forfeited' && match.turn === YOU
              const person = personId ? personOf(personId) : undefined
              return (
                <WalletUiEntry
                  amount={signed(entry.amount)}
                  came={entry.amount > 0n}
                  detail={entryDetail(entry, name, match?.state === 'open' ? 'open' : lost ? 'lost' : undefined)}
                  face={
                    person && personId ? (
                      <UiAvatar blur={blurOf(personId)} focus={person.focus} size={FACE} source={person.photo} />
                    ) : (
                      <UiUsdc size={FACE} />
                    )
                  }
                  // New ones come in at the top, so count from the end.
                  key={book.history.length - index}
                  last={index === book.history.length - 1}
                  onPress={personId ? () => open(personId) : undefined}
                  title={entryTitle(entry, name)}
                />
              )
            })}
          </View>
        ) : null}
        <UiTextButton onPress={() => void logout()} title="Sign out" />
        <UiTextButton
          onPress={() => (deleting ? undefined : askToDelete())}
          title={deleting ? 'Deleting…' : 'Delete account'}
        />
        <UiTextButton
          label="Privacy policy, opens the website"
          onPress={() => void WebBrowser.openBrowserAsync('https://usekite.love/privacy').catch(() => null)}
          title="Privacy policy"
        />
        {real === null ? null : (
          <View style={styles.network}>
            <UiStellar size={16} tint={color.muted} />
            <Text style={styles.networkText}>{real ? 'Runs on Stellar' : 'Runs on Stellar testnet'}</Text>
          </View>
        )}
        {real === null ? null : (
          <Text style={styles.notice}>
            {real
              ? 'The people here are sample people. The money is real USDC.'
              : 'The people here are sample people and the money is test money.'}
          </Text>
        )}
      </ScrollView>
      <UiStatusCover />
    </View>
  )
}

const styles = StyleSheet.create({
  body: { flexGrow: 1, gap: 16, paddingHorizontal: 20 },
  heading: { color: color.ink, fontFamily: font.heavy, fontSize: 23, letterSpacing: -0.5 },
  headingRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  history: { marginTop: 8 },
  network: { alignItems: 'center', alignSelf: 'center', flexDirection: 'row', gap: 6, marginTop: 8 },
  networkText: { color: color.muted, fontFamily: font.bold, fontSize: 14 },
  notice: { color: color.muted, fontFamily: font.body, fontSize: 13, marginTop: -8, textAlign: 'center' },
  screen: { backgroundColor: color.ground, flex: 1 },
  // As tall as the title of Chats.
  title: { lineHeight: 46, marginBottom: -8 },
})
