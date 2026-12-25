import { payout } from '@kite/sdk'
import { useRouter } from 'expo-router'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useMatches } from '@/features/match/data-access/match-provider'
import { hoursLeft, openChats, RULE, YOU, type Chat } from '@/features/match/util/match-book'
import { personOf } from '@/features/people/people'
import { color, font } from '@/ui/theme'
import { UiButton } from '@/ui/ui-button'
import { UiIcon } from '@/ui/ui-icon'
import { UiKite } from '@/ui/ui-kite'
import { UiQuietButton } from '@/ui/ui-quiet-button'
import { useTabBarInset } from '@/ui/use-tab-bar-inset'

import { ChatUiCard } from './ui/chat-ui-card'
import { ChatUiEndedRow } from './ui/chat-ui-ended-row'

const theyVanished = ({ match }: Chat) => match.state === 'forfeited' && match.turn !== YOU

export function ChatFeatureList() {
  const insets = useSafeAreaInsets()
  const tabBar = useTabBarInset()
  const router = useRouter()
  const { book, now } = useMatches()
  // Whoever is waiting for you comes first.
  const active = openChats(book).sort((x, y) => Number(y.match.turn === YOU) - Number(x.match.turn === YOU))
  const ended = book.chats.filter((chat) => chat.match.state !== 'open')

  const open = (chat: Chat) =>
    router.push({ pathname: theyVanished(chat) ? '/vanished/[id]' : '/chat/[id]', params: { id: chat.personId } })

  return (
    <ScrollView
      contentContainerStyle={[styles.body, { paddingBottom: tabBar + 16, paddingTop: insets.top + 8 }]}
      showsVerticalScrollIndicator={false}
      style={styles.screen}
    >
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>
          Chats
        </Text>
        <UiButton
          height={46}
          label="Meet someone new"
          onPress={() => router.navigate('/')}
          style={styles.add}
          tone="plain"
        >
          <UiIcon color={color.ink} name="plus" />
        </UiButton>
      </View>

      {active.length ? (
        <View style={styles.cards}>
          {active.map((chat) => {
            const person = personOf(chat.personId)
            return person ? (
              <ChatUiCard
                chat={chat}
                hours={hoursLeft(chat.match, now)}
                key={person.id}
                onPress={() => open(chat)}
                person={person}
              />
            ) : null
          })}
        </View>
      ) : (
        <View style={styles.empty}>
          <UiKite size={84} />
          <Text style={styles.emptyTitle}>Nobody in the air</Text>
          <UiQuietButton onPress={() => router.navigate('/')} title="Meet someone new" />
        </View>
      )}

      {ended.length ? (
        <View style={styles.ended}>
          <Text accessibilityRole="header" style={styles.section}>
            Ended
          </Text>
          {ended.map((chat) => {
            const person = personOf(chat.personId)
            return person ? (
              <ChatUiEndedRow
                amount={payout(chat.match, RULE)[YOU]}
                chat={chat}
                key={person.id}
                onPress={() => open(chat)}
                person={person}
                won={theyVanished(chat)}
              />
            ) : null
          })}
        </View>
      ) : null}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  add: { width: 46 },
  body: { flexGrow: 1 },
  cards: { gap: 10, paddingHorizontal: 12 },
  empty: {
    alignItems: 'center',
    backgroundColor: color.panel,
    borderRadius: 34,
    gap: 14,
    marginHorizontal: 12,
    padding: 28,
  },
  emptyTitle: { color: color.ink, fontFamily: font.heavy, fontSize: 24, letterSpacing: -0.5 },
  ended: { paddingHorizontal: 20, paddingTop: 30 },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 18,
    paddingHorizontal: 20,
  },
  screen: { backgroundColor: color.ground, flex: 1 },
  section: { color: color.ink, fontFamily: font.heavy, fontSize: 22, letterSpacing: -0.5, paddingBottom: 6 },
  title: { color: color.ink, fontFamily: font.heavy, fontSize: 40, letterSpacing: -1.2 },
})
