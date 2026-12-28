import { formatUsdc } from '@kite/sdk'
import { useRouter } from 'expo-router'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useMatches } from '@/features/match/data-access/match-provider'
import { chatWith, type Entry } from '@/features/match/util/match-book'
import { personOf } from '@/features/people/people'
import { color, font, screenTitle } from '@/ui/theme'
import type { IconName } from '@/ui/ui-icon'
import { useTabBarInset } from '@/ui/use-tab-bar-inset'

import { WalletUiBlind } from './ui/wallet-ui-blind'
import { WalletUiCard } from './ui/wallet-ui-card'
import { WalletUiEntry } from './ui/wallet-ui-entry'
import { WalletUiProfile } from './ui/wallet-ui-profile'
import { entryTitle, signed } from './util/history-copy'

const icons: Record<Entry['kind'], IconName> = {
  deposit: 'plus',
  goodbye: 'down',
  held: 'heart',
  keptGoing: 'down',
  wentQuiet: 'down',
  withdrawal: 'out',
}

export function WalletFeatureYou() {
  const insets = useSafeAreaInsets()
  const tabBar = useTabBarInset()
  const router = useRouter()
  const { blind, book, deposit, real, setBlind } = useMatches()

  const open = (personId: string) =>
    router.push({
      pathname: chatWith(book, personId)?.match.state === 'forfeited' ? '/vanished/[id]' : '/chat/[id]',
      params: { id: personId },
    })

  return (
    <ScrollView
      contentContainerStyle={[styles.body, { paddingBottom: tabBar + 16, paddingTop: insets.top + 8 }]}
      showsVerticalScrollIndicator={false}
      style={styles.screen}
    >
      <Text accessibilityRole="header" style={[screenTitle, styles.title]}>
        You
      </Text>
      <WalletUiProfile onEdit={() => router.push('/card')} record={book.record} />
      <WalletUiCard amount={formatUsdc(book.balance)} onDeposit={deposit} onWithdraw={() => router.push('/withdraw')} />
      <WalletUiBlind on={blind} onChange={setBlind} />
      {book.history.length ? (
        <View style={styles.history}>
          <Text accessibilityRole="header" style={styles.heading}>
            History
          </Text>
          {book.history.map((entry, index) => {
            const personId = 'personId' in entry ? entry.personId : undefined
            const name = (personId && personOf(personId)?.name) || 'someone'
            const holding = !!personId && chatWith(book, personId)?.match.state === 'open'
            return (
              <WalletUiEntry
                amount={signed(entry.amount)}
                came={entry.amount > 0n}
                icon={icons[entry.kind]}
                // New ones come in at the top, so count from the end.
                key={book.history.length - index}
                last={index === book.history.length - 1}
                onPress={personId ? () => open(personId) : undefined}
                title={entryTitle(entry, name, holding)}
              />
            )
          })}
        </View>
      ) : null}
      <Text style={styles.notice}>
        {real
          ? 'Kite runs on Stellar. The people here are sample people and the money is real USDC.'
          : 'Kite runs on the Stellar test network. The people here are sample people and the money is test money.'}
      </Text>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  body: { flexGrow: 1, gap: 16, paddingHorizontal: 20 },
  heading: { color: color.ink, fontFamily: font.heavy, fontSize: 23, letterSpacing: -0.5, marginBottom: 6 },
  history: { marginTop: 8 },
  notice: { color: color.muted, fontFamily: font.body, fontSize: 13, marginTop: 8, textAlign: 'center' },
  screen: { backgroundColor: color.ground, flex: 1 },
  // As tall as the title of Chats.
  title: { lineHeight: 46, marginBottom: -8 },
})
