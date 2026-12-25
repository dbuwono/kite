import { formatUsdc } from '@kite/sdk'
import { useRouter } from 'expo-router'
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'

import { useMatches } from '@/features/match/data-access/match-provider'
import { chatWith, held, openChats, RULE, type Entry } from '@/features/match/util/match-book'
import { personOf } from '@/features/people/people'
import { color, font, screenTitle } from '@/ui/theme'
import type { IconName } from '@/ui/ui-icon'
import { useTabBarInset } from '@/ui/use-tab-bar-inset'

import { WalletUiBlind } from './ui/wallet-ui-blind'
import { WalletUiCard } from './ui/wallet-ui-card'
import { WalletUiEntry } from './ui/wallet-ui-entry'
import { WalletUiProfile } from './ui/wallet-ui-profile'
import { entryTitle, signed } from './util/history-copy'

// Money cannot move until the app has a wallet, and the buttons say so. The address is a sample too, so it is never
// copied: nobody should send money to it.
const notYet = () => Alert.alert('No wallet yet', 'This version runs on sample money.')
const SAMPLE_ADDRESS = 'GBKQ…7XLT'

const icons: Record<Entry['kind'], IconName> = {
  deposit: 'plus',
  goodbye: 'down',
  held: 'heart',
  keptGoing: 'down',
  wentQuiet: 'down',
}

export function WalletFeatureYou() {
  const insets = useSafeAreaInsets()
  const tabBar = useTabBarInset()
  const router = useRouter()
  const { blind, book, setBlind } = useMatches()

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
      <Svg height={150} pointerEvents="none" style={styles.ribbon} viewBox="0 0 240 150" width={240}>
        <Path d="M0 74C44 34 96 34 150 58L110 74C70 56 34 58 0 74Z" fill={color.blush} opacity={0.6} />
        <Path d="M84 82C124 40 160 14 204 0H240V92C196 54 146 50 84 82Z" fill={color.blush} />
      </Svg>
      <Text accessibilityRole="header" style={[screenTitle, styles.title]}>
        You
      </Text>
      <WalletUiProfile onEdit={() => router.push('/card')} record={book.record} />
      <WalletUiCard
        address={SAMPLE_ADDRESS}
        amount={formatUsdc(book.balance)}
        held={formatUsdc(held(book, RULE))}
        onCopy={notYet}
        onDeposit={notYet}
        onWithdraw={notYet}
        openChats={openChats(book).length}
      />
      <WalletUiBlind on={blind} onChange={setBlind} />
      {book.history.length ? (
        <View style={styles.history}>
          <Text accessibilityRole="header" style={styles.heading}>
            History
          </Text>
          {book.history.map((entry, index) => {
            const personId = entry.kind === 'deposit' ? undefined : entry.personId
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
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  body: { flexGrow: 1, gap: 16, paddingHorizontal: 20 },
  heading: { color: color.ink, fontFamily: font.heavy, fontSize: 23, letterSpacing: -0.5, marginBottom: 6 },
  history: { marginTop: 8 },
  ribbon: { position: 'absolute', right: 0, top: 0 },
  screen: { backgroundColor: color.ground, flex: 1 },
  // As tall as the title of Chats.
  title: { lineHeight: 46, marginBottom: -8 },
})
