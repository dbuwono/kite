import { useRouter } from 'expo-router'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useMatches } from '@/features/match/data-access/match-provider'
import { YOU, type Chat } from '@/features/match/util/match-book'
import { personOf } from '@/features/people/people'
import { WorldUiBadge } from '@/features/world/ui/world-ui-badge'
import { color, font, screenTitle } from '@/ui/theme'
import { UiKite } from '@/ui/ui-kite'
import { UiQuietButton } from '@/ui/ui-quiet-button'
import { UiStatusCover } from '@/ui/ui-status-cover'
import { useTabBarInset } from '@/ui/use-tab-bar-inset'

import { ChatUiRow } from './ui/chat-ui-row'

const theyVanished = ({ match }: Chat) => match.state === 'forfeited' && match.turn !== YOU

const rank = ({ match }: Chat) => (match.state !== 'open' ? 2 : match.turn === YOU ? 0 : 1)

export function ChatFeatureList() {
  const insets = useSafeAreaInsets()
  const tabBar = useTabBarInset()
  const router = useRouter()
  const { blurOf, book, now, rule } = useMatches()
  const rows = [...book.chats]
    .sort((x, y) => rank(x) - rank(y))
    .flatMap((chat) => {
      const person = personOf(chat.personId)
      return person ? [{ chat, person }] : []
    })

  const open = (chat: Chat) =>
    router.push({ pathname: theyVanished(chat) ? '/vanished/[id]' : '/chat/[id]', params: { id: chat.personId } })

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: tabBar + 16, paddingTop: insets.top + 8 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.head}>
          <Text accessibilityRole="header" style={[screenTitle, styles.title]}>
            Chats
          </Text>
          <WorldUiBadge />
        </View>
        {rows.length ? (
          rows.map(({ chat, person }, index) => (
            <ChatUiRow
              blur={blurOf(person.id)}
              chat={chat}
              key={person.id}
              last={index === rows.length - 1}
              now={now}
              onPress={() => open(chat)}
              person={person}
              rule={rule}
            />
          ))
        ) : (
          <View style={styles.empty}>
            <UiKite size={84} />
            <Text style={styles.emptyTitle}>No chats yet</Text>
            <UiQuietButton onPress={() => router.navigate('/')} title="Meet someone new" />
          </View>
        )}
      </ScrollView>
      <UiStatusCover />
    </View>
  )
}

const styles = StyleSheet.create({
  body: { flexGrow: 1, paddingHorizontal: 20 },
  empty: { alignItems: 'center', flex: 1, gap: 14, justifyContent: 'center' },
  emptyTitle: { color: color.ink, fontFamily: font.heavy, fontSize: 24, letterSpacing: -0.5 },
  head: { alignItems: 'center', flexDirection: 'row', gap: 10, marginBottom: 6 },
  screen: { backgroundColor: color.ground, flex: 1 },
  // As tall as the row Kite sits in on Discover, so the title stays put between tabs.
  title: { lineHeight: 46 },
})
