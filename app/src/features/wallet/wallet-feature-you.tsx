import { formatUsdc } from '@kite/sdk'
import { useRouter } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { useRef, useState } from 'react'
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { plainWords, saidNo } from '@/features/chain/words'
import { forgetMatches } from '@/features/match/data-access/match-store'
import { useMatches } from '@/features/match/data-access/match-provider'
import { useAccount } from '@/features/account/account-provider'
import { chatWith, holdsStake, YOU } from '@/features/match/util/match-book'
import { usePeople } from '@/features/people/data-access/people-provider'
import { forgetPeople } from '@/features/people/data-access/people-store'
import { useProfile } from '@/features/profile/data-access/profile-provider'
import { WorldUiBadge } from '@/features/world/ui/world-ui-badge'
import { useWorld } from '@/features/world/world-provider'
import { color, font, screenTitle } from '@/ui/theme'
import { UiStellar, UiUsdc } from '@/ui/ui-marks'
import { UiAvatar } from '@/ui/ui-photo'
import { UiQuietButton } from '@/ui/ui-quiet-button'
import { UiStatusCover } from '@/ui/ui-status-cover'
import { useTabBarInset } from '@/ui/use-tab-bar-inset'

import { WalletUiAccount } from './ui/wallet-ui-account'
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
  const { accounts, address, logout, remove } = useAccount()
  const { forget } = useProfile()
  const { canChoose, world } = useWorld()
  const { personOf } = usePeople()
  const [deleting, setDeleting] = useState(false)
  // Two quick taps can put up two questions.
  const busy = useRef(false)

  const deleteAccount = async () => {
    if (busy.current) return
    busy.current = true
    setDeleting(true)
    try {
      await remove()
    } catch (e) {
      busy.current = false
      setDeleting(false)
      return saidNo(e)
        ? // The refusal is about real money, which does not show while you are in the demo.
          Alert.alert(
            world === 'demo' ? 'Look at your real account first' : 'Your account was not deleted',
            plainWords(e),
          )
        : Alert.alert(
            'We could not confirm it',
            'Your account may already be gone, so do not add money. Tap Delete account again in a minute.',
          )
    }
    // Only now: while signed in, the chats would be saved again and an empty card would ask for a new one.
    try {
      for (const account of accounts) {
        forgetMatches(account)
        forgetPeople(account)
      }
    } finally {
      forget()
    }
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
        <View style={styles.head}>
          <Text accessibilityRole="header" style={[screenTitle, styles.title]}>
            You
          </Text>
          <WorldUiBadge />
        </View>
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
                  detail={entryDetail(entry, name, match && holdsStake(match) ? 'open' : lost ? 'lost' : undefined)}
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
        <WalletUiAccount
          deleting={deleting}
          onDelete={askToDelete}
          onPrivacy={() => void WebBrowser.openBrowserAsync('https://usekite.love/privacy').catch(() => null)}
          onSignOut={() => void logout()}
          onSwitch={canChoose ? () => router.push('/world') : undefined}
          switchTitle={world === 'demo' ? 'Meet real people' : 'Try the demo'}
        />
        {real === null ? null : (
          <View style={styles.network}>
            <UiStellar size={16} tint={color.muted} />
            <Text style={styles.networkText}>{real ? 'Runs on Stellar' : 'Runs on Stellar testnet'}</Text>
          </View>
        )}
        {real === null ? null : (
          <Text style={styles.notice}>
            {real ? 'The money here is real USDC.' : 'The people here are sample people and the money is test money.'}
          </Text>
        )}
      </ScrollView>
      <UiStatusCover />
    </View>
  )
}

const styles = StyleSheet.create({
  body: { flexGrow: 1, gap: 16, paddingHorizontal: 20 },
  head: { alignItems: 'center', flexDirection: 'row', gap: 10, marginBottom: -8 },
  heading: { color: color.ink, fontFamily: font.heavy, fontSize: 23, letterSpacing: -0.5 },
  headingRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  history: { marginTop: 8 },
  network: { alignItems: 'center', alignSelf: 'center', flexDirection: 'row', gap: 6, marginTop: 8 },
  networkText: { color: color.muted, fontFamily: font.bold, fontSize: 14 },
  notice: { color: color.muted, fontFamily: font.body, fontSize: 13, marginTop: -8, textAlign: 'center' },
  screen: { backgroundColor: color.ground, flex: 1 },
  // As tall as the title of Chats.
  title: { lineHeight: 46 },
})
