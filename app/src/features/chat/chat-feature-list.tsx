import { useRouter } from 'expo-router'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useMatches } from '@/features/match/data-access/match-provider'
import { chatWith, holdsStake, YOU, type Chat } from '@/features/match/util/match-book'
import { usePeople } from '@/features/people/data-access/people-provider'
import { WorldUiBadge } from '@/features/world/ui/world-ui-badge'
import { color, font, screenTitle } from '@/ui/theme'
import { UiKite } from '@/ui/ui-kite'
import { UiQuietButton } from '@/ui/ui-quiet-button'
import { UiStatusCover } from '@/ui/ui-status-cover'
import { useTabBarInset } from '@/ui/use-tab-bar-inset'

import { ChatUiNew } from './ui/chat-ui-new'
import { ChatUiRow } from './ui/chat-ui-row'

const theyVanished = ({ match }: Chat) => match.state === 'forfeited' && match.turn !== YOU

const rank = ({ match }: Chat) => (!holdsStake(match) ? 2 : match.state === 'open' && match.turn === YOU ? 0 : 1)

export function ChatFeatureList() {
  const insets = useSafeAreaInsets()
  const tabBar = useTabBarInset()
  const router = useRouter()
  const { blurOf, book, invites, now, rule, sending } = useMatches()
  const { pairs, personOf } = usePeople()
  const rows = [...book.chats]
    .sort((x, y) => rank(x) - rank(y))
    .flatMap((chat) => {
      const person = personOf(chat.personId)
      return person ? [{ chat, person }] : []
    })

  // You both said yes and no stake of yours is in. The ones who put theirs in already come first.
  const fresh = pairs
    .map((person) => ({ invite: invites.find((i) => i.personId === person.id), person }))
    .filter(({ invite, person }) => {
      const chat = chatWith(book, person.id)
      return !chat || (!!invite && !holdsStake(chat.match))
    })
    .sort((x, y) => Number(!!y.invite) - Number(!!x.invite))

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
        {fresh.map(({ invite, person }) => (
          <ChatUiNew
            blur={blurOf(person.id)}
            deadline={invite?.deadline}
            key={person.id}
            now={now}
            onPress={() => router.push({ pathname: '/matched/[id]', params: { id: person.id } })}
            person={person}
          />
        ))}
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
              sending={sending.includes(person.id)}
            />
          ))
        ) : fresh.length ? null : (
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
