import { payout } from '@kite/sdk'
import { useRouter } from 'expo-router'
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useMatches } from '@/features/match/data-access/match-provider'
import { held, openChats, RULE, usdc, YOU } from '@/features/match/util/match-book'
import { personOf } from '@/features/people/people'
import { color, font } from '@/ui/theme'
import { UiButton } from '@/ui/ui-button'
import { UiMiniKite } from '@/ui/ui-kite'
import { UiAvatar } from '@/ui/ui-photo'
import { useTabBarInset } from '@/ui/use-tab-bar-inset'

import { WalletUiHeldKites } from './ui/wallet-ui-held-kites'

// Money cannot move until the app has a wallet, and the buttons say so.
const notYet = () => Alert.alert('No wallet yet', 'This version runs on sample money.')

export function WalletFeatureYou() {
  const insets = useSafeAreaInsets()
  const tabBar = useTabBarInset()
  const router = useRouter()
  const { book, now } = useMatches()
  const { goodbyes, keptGoing, vanished } = book.record
  const inTheAir = held(book, RULE)
  const wentQuiet = book.chats.filter((chat) => chat.match.state === 'forfeited' && chat.match.turn !== YOU)

  return (
    <ScrollView
      alwaysBounceVertical={false}
      contentContainerStyle={[styles.body, { paddingBottom: tabBar + 12, paddingTop: insets.top + 4 }]}
      showsVerticalScrollIndicator={false}
      style={styles.screen}
    >
      <View style={styles.balance}>
        <Text accessibilityLabel={`${usdc(book.balance)} USDC`} maxFontSizeMultiplier={1.1} style={styles.amount}>
          {usdc(book.balance)}
        </Text>
        <View style={styles.balanceText}>
          <Text style={styles.unit}>USDC</Text>
          <Text style={styles.air}>{inTheAir ? `${usdc(inTheAir)} more in the air` : 'Nothing in the air'}</Text>
        </View>
      </View>
      <View style={styles.actions}>
        <UiButton height={50} label="Add USDC" onPress={notYet} title="Add" />
        <UiButton height={50} label="Withdraw USDC" onPress={notYet} title="Withdraw" tone="plain" />
      </View>

      <WalletUiHeldKites chats={openChats(book)} now={now} />

      <View style={styles.sheet}>
        <Text accessibilityRole="header" style={styles.heading}>
          {vanished
            ? `You went quiet ${vanished === 1 ? 'once' : `${vanished} times`}`
            : 'You never leave anyone hanging'}
        </Text>
        <View style={styles.kites}>
          {Array.from({ length: keptGoing + goodbyes }, (_, i) => (
            <UiMiniKite key={i} tint={i < keptGoing ? color.red : color.ink} />
          ))}
        </View>
        <View style={styles.legend}>
          <Text style={[styles.count, { color: color.red }]}>{keptGoing} kept going</Text>
          <Text style={[styles.count, { color: color.ink }]}>
            {goodbyes} {goodbyes === 1 ? 'goodbye' : 'goodbyes'}
          </Text>
        </View>
        {wentQuiet.map((chat) => {
          const person = personOf(chat.personId)
          if (!person) return null
          return (
            <Pressable
              accessibilityRole="button"
              key={person.id}
              onPress={() => router.push({ pathname: '/vanished/[id]', params: { id: person.id } })}
              style={({ pressed }) => [styles.quiet, pressed && styles.quietPressed]}
            >
              <UiAvatar focus={person.focus} size={46} source={person.photo} />
              <Text style={styles.quietText}>{person.name} went quiet</Text>
              <Text style={styles.quietAmount}>+{usdc(payout(chat.match, RULE)[YOU])}</Text>
            </Pressable>
          )
        })}
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 10, paddingHorizontal: 20 },
  air: { color: color.muted, fontFamily: font.body, fontSize: 17 },
  amount: { color: color.ink, fontFamily: font.heavy, fontSize: 116, letterSpacing: -4, lineHeight: 128 },
  balance: { alignItems: 'center', flexDirection: 'row', gap: 12, paddingHorizontal: 20 },
  balanceText: { flex: 1 },
  body: { flexGrow: 1, justifyContent: 'space-between' },
  count: { fontFamily: font.bold, fontSize: 15 },
  heading: { color: color.ink, fontFamily: font.heavy, fontSize: 21, letterSpacing: -0.5, textAlign: 'center' },
  kites: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  legend: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  quiet: {
    alignItems: 'center',
    backgroundColor: color.gold,
    borderRadius: 29,
    flexDirection: 'row',
    gap: 11,
    marginTop: 14,
    padding: 6,
    paddingRight: 18,
  },
  quietAmount: { color: color.ink, fontFamily: font.heavy, fontSize: 21 },
  quietPressed: { opacity: 0.8 },
  quietText: { color: color.ink, flex: 1, fontFamily: font.bold, fontSize: 17 },
  screen: { backgroundColor: color.ground, flex: 1 },
  sheet: {
    backgroundColor: color.panel,
    borderRadius: 36,
    marginHorizontal: 8,
    paddingBottom: 18,
    paddingHorizontal: 18,
    paddingTop: 48,
  },
  unit: { color: color.ink, fontFamily: font.heavy, fontSize: 32, letterSpacing: -0.8, lineHeight: 36 },
})
