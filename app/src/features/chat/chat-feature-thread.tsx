import { canReply, payout } from '@kite/sdk'
import { Redirect, useRouter } from 'expo-router'
import { useRef, useState, type ComponentRef } from 'react'
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useMatches } from '@/features/match/data-access/match-provider'
import { chatWith, repliesToGo, RULE, usdc, YOU } from '@/features/match/util/match-book'
import { repliesLine, timeLeft } from '@/features/match/util/match-copy'
import { personOf } from '@/features/people/people'
import { color, font } from '@/ui/theme'
import { UiButton } from '@/ui/ui-button'
import { UiIcon } from '@/ui/ui-icon'
import { UiQuietButton } from '@/ui/ui-quiet-button'

import { ChatUiProgress } from './ui/chat-ui-progress'

export function ChatFeatureThread({ personId }: { personId: string }) {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const { book, now, say } = useMatches()
  const [draft, setDraft] = useState('')
  const thread = useRef<ComponentRef<typeof ScrollView>>(null)
  const person = personOf(personId)
  const chat = chatWith(book, personId)
  if (!person || !chat) return <Redirect href="/chats" />

  const { match, messages } = chat
  const live = match.state === 'open'
  const yourTurn = canReply(match, YOU, now)
  const back = `${usdc(payout(match, RULE)[YOU])} USDC came back to you`

  const send = () => {
    if (!yourTurn || !draft.trim()) return
    say(personId, draft)
    setDraft('')
  }

  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={-insets.bottom}
      style={[styles.screen, { paddingTop: insets.top + 8 }]}
    >
      <View style={styles.header}>
        <UiButton
          height={46}
          label="Back to chats"
          onPress={() => router.dismissTo('/chats')}
          style={styles.back}
          tone="plain"
        >
          <UiIcon color={color.ink} name="back" />
        </UiButton>
        <Text accessibilityRole="header" numberOfLines={1} style={styles.name}>
          {person.name}
        </Text>
        {live ? (
          <UiQuietButton
            label={`Say goodbye to ${person.name}`}
            onPress={() => router.push({ pathname: '/goodbye/[id]', params: { id: personId } })}
            title="Goodbye"
          />
        ) : (
          <View style={styles.back} />
        )}
      </View>

      <ChatUiProgress person={person} progress={1 - repliesToGo(match, RULE) / (RULE.goal * 2)} />
      <Text style={styles.status}>{live ? repliesLine(match, RULE) : back}</Text>

      <ScrollView
        contentContainerStyle={styles.messages}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => thread.current?.scrollToEnd({ animated: true })}
        ref={thread}
        style={styles.thread}
      >
        {messages.length || !yourTurn ? null : (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Say hi first</Text>
            <Text style={styles.status}>{person.name} is waiting for you.</Text>
          </View>
        )}
        {messages.map((message, i) => {
          const mine = message.from === YOU
          return (
            <View key={i} style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
              <Text style={[styles.message, mine && styles.messageMine]}>{message.text}</Text>
            </View>
          )
        })}
      </ScrollView>

      {live ? (
        <View style={[styles.composer, { paddingBottom: insets.bottom + 10 }]}>
          <View style={styles.clock}>
            <Text style={styles.turn}>{match.turn === YOU ? 'Your turn' : `${person.name}'s turn`}</Text>
            <Text style={styles.turn}>{timeLeft(match, now)}</Text>
          </View>
          <View style={styles.field}>
            <TextInput
              accessibilityLabel={`Reply to ${person.name}`}
              editable={yourTurn}
              maxFontSizeMultiplier={1.4}
              onChangeText={setDraft}
              onSubmitEditing={send}
              placeholder={yourTurn ? `Reply to ${person.name}` : `Waiting for ${person.name}`}
              placeholderTextColor={color.muted}
              returnKeyType="send"
              style={styles.input}
              submitBehavior="submit"
              value={draft}
            />
            <UiButton disabled={!yourTurn || !draft.trim()} height={46} label="Send" onPress={send} style={styles.send}>
              <UiIcon color={color.white} name="up" />
            </UiButton>
          </View>
        </View>
      ) : (
        <View style={[styles.composer, { paddingBottom: insets.bottom + 12 }]}>
          <UiButton
            height={68}
            label="Meet someone new"
            onPress={() => router.dismissTo('/')}
            title="Meet someone new"
          />
        </View>
      )}
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  back: { width: 46 },
  bubble: { borderRadius: 24, maxWidth: '80%', paddingHorizontal: 18, paddingVertical: 12 },
  clock: { flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 8, paddingHorizontal: 4 },
  composer: { paddingHorizontal: 20, paddingTop: 8 },
  empty: { flex: 1, gap: 6, justifyContent: 'center' },
  emptyTitle: {
    color: color.ink,
    fontFamily: font.heavy,
    fontSize: 34,
    letterSpacing: -0.9,
    textAlign: 'center',
  },
  field: {
    alignItems: 'center',
    backgroundColor: color.panel,
    borderRadius: 24,
    flexDirection: 'row',
    gap: 8,
    paddingLeft: 20,
    paddingRight: 9,
    paddingVertical: 9,
  },
  header: { alignItems: 'center', flexDirection: 'row', gap: 12, paddingHorizontal: 20 },
  input: { color: color.ink, flex: 1, fontFamily: font.body, fontSize: 17, height: 50, padding: 0 },
  message: { color: color.ink, fontFamily: font.body, fontSize: 17, lineHeight: 23 },
  messageMine: { color: color.white },
  messages: { flexGrow: 1, gap: 9, paddingBottom: 12, paddingHorizontal: 20, paddingTop: 18 },
  mine: { alignSelf: 'flex-end', backgroundColor: color.ink },
  name: { color: color.ink, flex: 1, fontFamily: font.heavy, fontSize: 26, letterSpacing: -0.6 },
  screen: { backgroundColor: color.ground, flex: 1 },
  send: { width: 54 },
  status: { color: color.muted, fontFamily: font.body, fontSize: 16, paddingHorizontal: 20, textAlign: 'center' },
  theirs: { alignSelf: 'flex-start', backgroundColor: color.panel },
  thread: { flex: 1 },
  turn: { color: color.ink, fontFamily: font.bold, fontSize: 16 },
})
