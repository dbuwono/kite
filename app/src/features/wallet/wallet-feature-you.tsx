import { payout } from '@kite/sdk'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useMatches } from '@/features/match/data-access/match-provider'
import { cameBack, held, matchesLeft, openChats, RULE, usdc, wonChats, YOU } from '@/features/match/util/match-book'
import { timeLeft } from '@/features/match/util/match-copy'
import { personOf } from '@/features/people/people'
import { color, font } from '@/ui/theme'
import { UiMiniKite } from '@/ui/ui-kite'
import { UiAvatar } from '@/ui/ui-photo'
import { UiQuietButton } from '@/ui/ui-quiet-button'
import { UiSegments } from '@/ui/ui-segments'
import { useTabBarInset } from '@/ui/use-tab-bar-inset'

import { WalletUiBalance } from './ui/wallet-ui-balance'
import { WalletUiRow } from './ui/wallet-ui-row'

// Money cannot move until the app has a wallet, and the buttons say so.
const notYet = () => Alert.alert('No wallet yet', 'This version runs on sample money.')

type ViewKey = 'air' | 'back'

export function WalletFeatureYou() {
  const insets = useSafeAreaInsets()
  const tabBar = useTabBarInset()
  const { book } = useMatches()
  const [view, setView] = useState<ViewKey>('air')

  return (
    <ScrollView
      alwaysBounceVertical={false}
      contentContainerStyle={[styles.body, { paddingBottom: tabBar + 16, paddingTop: insets.top + 4 }]}
      showsVerticalScrollIndicator={false}
      style={styles.screen}
    >
      <WalletUiBalance
        amount={usdc(book.balance)}
        each={usdc(RULE.stake)}
        matches={matchesLeft(book, RULE)}
        onDeposit={notYet}
        onWithdraw={notYet}
      />
      <View style={styles.tabs}>
        <UiSegments<ViewKey>
          onChange={setView}
          options={[
            { key: 'air', title: 'In the air', value: usdc(held(book, RULE)) },
            { key: 'back', title: 'Came back', value: usdc(cameBack(book, RULE)) },
          ]}
          value={view}
        />
      </View>
      {view === 'air' ? <InTheAir /> : <CameBack />}
    </ScrollView>
  )
}

function InTheAir() {
  const router = useRouter()
  const { book, now } = useMatches()
  const chats = openChats(book)
  if (!chats.length) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>Nothing in the air</Text>
        <UiQuietButton onPress={() => router.navigate('/')} title="Meet someone new" />
      </View>
    )
  }
  return chats.map(({ match, personId }, index) => {
    const person = personOf(personId)
    return person ? (
      <WalletUiRow
        amount={usdc(RULE.stake)}
        key={personId}
        last={index === chats.length - 1}
        note={timeLeft(match, now)}
        onPress={() => router.push({ pathname: '/chat/[id]', params: { id: personId } })}
        title={person.name}
      >
        <UiAvatar focus={person.focus} size={56} source={person.photo} />
      </WalletUiRow>
    ) : null
  })
}

function CameBack() {
  const router = useRouter()
  const { book } = useMatches()
  const { goodbyes, keptGoing } = book.record
  const stakes = (count: number) => `+${usdc(RULE.stake * BigInt(count))}`
  const yours = `Your ${usdc(RULE.stake)} came back each time`
  return (
    <>
      {wonChats(book).map(({ match, personId }) => {
        const person = personOf(personId)
        return person ? (
          <WalletUiRow
            amount={`+${usdc(payout(match, RULE)[YOU])}`}
            highlight
            key={personId}
            note="Went quiet, so you got both"
            onPress={() => router.push({ pathname: '/vanished/[id]', params: { id: personId } })}
            title={person.name}
          >
            <UiAvatar focus={person.focus} size={56} source={person.photo} />
          </WalletUiRow>
        ) : null
      })}
      <WalletUiRow amount={stakes(keptGoing)} note={yours} title={`${keptGoing} kept going`}>
        <UiMiniKite tint={color.red} />
      </WalletUiRow>
      <WalletUiRow
        amount={stakes(goodbyes)}
        last
        note={yours}
        title={`${goodbyes} ${goodbyes === 1 ? 'goodbye' : 'goodbyes'}`}
      >
        <UiMiniKite tint={color.ink} />
      </WalletUiRow>
    </>
  )
}

const styles = StyleSheet.create({
  body: { flexGrow: 1, paddingHorizontal: 20 },
  empty: { alignItems: 'center', gap: 14, paddingTop: 44 },
  emptyTitle: { color: color.ink, fontFamily: font.heavy, fontSize: 24, letterSpacing: -0.5 },
  screen: { backgroundColor: color.ground, flex: 1 },
  tabs: { paddingBottom: 8, paddingTop: 32 },
})
