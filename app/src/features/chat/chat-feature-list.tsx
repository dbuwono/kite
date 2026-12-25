import { payout } from '@kite/sdk'
import { useRouter } from 'expo-router'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useMatches } from '@/features/match/data-access/match-provider'
import { hoursLeft, openChats, RULE, usdc, YOU, type Chat } from '@/features/match/util/match-book'
import { personOf } from '@/features/people/people'
import { color, font } from '@/ui/theme'
import { UiButton } from '@/ui/ui-button'
import { UiIcon } from '@/ui/ui-icon'
import { UiAvatar } from '@/ui/ui-photo'

import { preview } from './util/preview'

export function ChatFeatureList() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const { book, now } = useMatches()
  const active = openChats(book)
  const ended = book.chats.filter((chat) => chat.match.state !== 'open')

  const open = (chat: Chat) => {
    const vanished = chat.match.state === 'forfeited' && chat.match.turn !== YOU
    router.push({ pathname: vanished ? '/vanished/[id]' : '/chat/[id]', params: { id: chat.personId } })
  }

  const row = (chat: Chat) => {
    const person = personOf(chat.personId)
    if (!person) return null
    const live = chat.match.state === 'open'
    const yourTurn = live && chat.match.turn === YOU
    const side = live ? `${hoursLeft(chat.match, now)}h left` : `${usdc(payout(chat.match, RULE)[YOU])} USDC back`
    return (
      <Pressable
        accessibilityLabel={`${person.name}. ${preview(chat, person.name)}. ${yourTurn ? 'Your turn. ' : ''}${side}`}
        accessibilityRole="button"
        key={person.id}
        onPress={() => open(chat)}
        style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      >
        <UiAvatar dim={!live} focus={person.focus} size={56} source={person.photo} />
        <View style={styles.rowText}>
          <Text style={styles.name}>{person.name}</Text>
          <Text numberOfLines={1} style={[styles.preview, yourTurn && styles.previewTurn]}>
            {preview(chat, person.name)}
          </Text>
        </View>
        <View style={styles.side}>
          {yourTurn ? <Text style={styles.badge}>Your turn</Text> : null}
          <Text style={styles.time}>{side}</Text>
        </View>
      </Pressable>
    )
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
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
      <ScrollView contentContainerStyle={styles.sheetBody} style={styles.sheet}>
        <Text style={styles.section}>Active</Text>
        {active.length ? active.map(row) : <Text style={styles.none}>Nobody in the air right now.</Text>}
        {ended.length ? <Text style={[styles.section, styles.sectionNext]}>Ended</Text> : null}
        {ended.map(row)}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  add: { width: 46 },
  badge: {
    backgroundColor: color.red,
    borderRadius: 11,
    color: color.white,
    fontFamily: font.bold,
    fontSize: 13,
    overflow: 'hidden',
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20 },
  name: { color: color.ink, fontFamily: font.bold, fontSize: 18 },
  none: { color: color.muted, fontFamily: font.body, fontSize: 16, paddingHorizontal: 8, paddingVertical: 14 },
  preview: { color: color.muted, fontFamily: font.body, fontSize: 16 },
  previewTurn: { color: color.ink, fontFamily: font.bold },
  row: { alignItems: 'center', borderRadius: 24, flexDirection: 'row', gap: 13, padding: 8 },
  rowPressed: { backgroundColor: color.panelPressed },
  rowText: { flex: 1, gap: 1 },
  screen: { backgroundColor: color.ground, flex: 1 },
  section: { color: color.muted, fontFamily: font.bold, fontSize: 15, paddingBottom: 6, paddingHorizontal: 8 },
  sectionNext: { paddingTop: 18 },
  sheet: { backgroundColor: color.panel, borderRadius: 36, flex: 1, marginHorizontal: 8, marginTop: 18 },
  sheetBody: { paddingHorizontal: 10, paddingVertical: 22 },
  side: { alignItems: 'flex-end', gap: 4 },
  time: { color: color.muted, fontFamily: font.body, fontSize: 14 },
  title: { color: color.ink, fontFamily: font.heavy, fontSize: 40, letterSpacing: -1.2 },
})
