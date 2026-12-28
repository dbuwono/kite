import { Redirect, useRouter } from 'expo-router'
import { useRef, useState, type ComponentRef } from 'react'
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useMatches } from '@/features/match/data-access/match-provider'
import { canWrite, chatWith, repliesToGo, YOU } from '@/features/match/util/match-book'
import { closedLine, repliesLeft, thenBothBack, timeLeft } from '@/features/match/util/match-copy'
import { personOf } from '@/features/people/people'
import { color, font } from '@/ui/theme'
import { UiButton } from '@/ui/ui-button'
import { UiIcon } from '@/ui/ui-icon'
import { UiQuietButton } from '@/ui/ui-quiet-button'
import { UiRoundButton } from '@/ui/ui-round-button'
import { UiTextButton } from '@/ui/ui-text-button'

import { ChatUiProgress } from './ui/chat-ui-progress'

const openers = (name: string) => [`Hi ${name}!`, 'How was your day?', 'Any plans this weekend?']

export function ChatFeatureThread({ personId }: { personId: string }) {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const { blurOf, book, now, say, sending, rule } = useMatches()
  const [draft, setDraft] = useState('')
  const [writing, setWriting] = useState(false)
  const thread = useRef<ComponentRef<typeof ScrollView>>(null)
  const input = useRef<ComponentRef<typeof TextInput>>(null)
  const person = personOf(personId)
  const chat = chatWith(book, personId)
  if (!person || !chat) return <Redirect href="/chats" />

  const { match, messages } = chat
  // The stake you won gets its own page, at the moment it happens and not only from the list later.
  if (match.state === 'forfeited' && match.turn !== YOU)
    return <Redirect href={{ pathname: '/vanished/[id]', params: { id: personId } }} />

  const live = match.state === 'open'
  const open = canWrite(match, now)
  const yourTurn = open && match.turn === YOU
  const progress = 1 - repliesToGo(match, rule) / (rule.goal * 2)
  const onItsWay = sending.includes(personId)
  const status = !live
    ? closedLine(match, rule, person.name)
    : !open
      ? 'Time ran out'
      : onItsWay
        ? 'Sending…'
        : `${yourTurn ? 'Your turn' : `${person.name}'s turn`}, ${timeLeft(match, now)}`

  const send = () => {
    if (!open || !draft.trim()) return
    // A reply the chain refused comes back to the field, unless something new was typed meanwhile.
    if (say(personId, draft, (text) => setDraft((typed) => typed || text))) setDraft('')
  }

  // It lands in the field and is not sent yet, so you can still make it yours.
  const start = (opener: string) => {
    setDraft(opener)
    input.current?.focus()
  }

  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={-insets.bottom}
      style={[styles.screen, { paddingTop: insets.top + 8 }]}
    >
      <View style={styles.header}>
        <UiRoundButton icon="back" label="Back to chats" onPress={() => router.dismissTo('/chats')} />
        <Text accessibilityRole="header" numberOfLines={1} style={styles.name}>
          {person.name}
        </Text>
        {live ? (
          <UiTextButton
            label={`Say goodbye to ${person.name}`}
            onPress={() => router.push({ pathname: '/goodbye/[id]', params: { id: personId } })}
            title="Goodbye"
          />
        ) : (
          <View style={styles.back} />
        )}
      </View>

      <ChatUiProgress
        blur={blurOf(personId)}
        person={person}
        progress={progress}
        status={status}
        tip={live ? { detail: thenBothBack(rule), title: repliesLeft(match, rule) } : undefined}
        urgent={yourTurn && !onItsWay}
      />

      <ScrollView
        contentContainerStyle={styles.messages}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => thread.current?.scrollToEnd({ animated: true })}
        ref={thread}
        style={styles.thread}
      >
        {messages.length || !yourTurn ? null : (
          // The keyboard leaves little room under the tooltip, so then only the openers stay, by the field.
          <View style={[styles.empty, writing && styles.emptyWriting]}>
            {writing ? null : <Text style={styles.emptyTitle}>Say hi first</Text>}
            <View style={styles.openers}>
              {openers(person.name).map((opener) => (
                <UiQuietButton key={opener} label={`Write: ${opener}`} onPress={() => start(opener)} title={opener} />
              ))}
            </View>
          </View>
        )}
        {messages.map((message, i) => {
          const mine = message.from === YOU
          return (
            <View
              accessibilityLabel={`${mine ? 'You' : person.name}: ${message.text}`}
              accessible
              key={i}
              style={[
                styles.bubble,
                mine ? styles.mine : styles.theirs,
                mine && onItsWay && i === messages.length - 1 && styles.onItsWay,
              ]}
            >
              <Text style={[styles.message, mine && styles.messageMine]}>{message.text}</Text>
            </View>
          )
        })}
      </ScrollView>

      {live ? (
        <View style={[styles.composer, { paddingBottom: insets.bottom + 10 }]}>
          <View style={styles.field}>
            <TextInput
              accessibilityLabel={`Message to ${person.name}`}
              cursorColor={color.red}
              editable={open}
              maxFontSizeMultiplier={1.4}
              onBlur={() => setWriting(false)}
              onChangeText={setDraft}
              onFocus={() => setWriting(true)}
              onSubmitEditing={send}
              placeholder={!open ? 'Time ran out' : yourTurn ? `Reply to ${person.name}` : `Message ${person.name}`}
              placeholderTextColor={color.muted}
              ref={input}
              returnKeyType="send"
              selectionColor={color.red}
              style={styles.input}
              submitBehavior="submit"
              value={draft}
            />
            <UiButton disabled={!open || !draft.trim()} height={46} label="Send" onPress={send} style={styles.send}>
              <UiIcon color={color.white} name="up" />
            </UiButton>
          </View>
        </View>
      ) : (
        <View style={[styles.composer, { paddingBottom: insets.bottom + 12 }]}>
          <UiButton label="Meet someone new" onPress={() => router.dismissTo('/')} title="Meet someone new" />
        </View>
      )}
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  back: { width: 46 },
  bubble: { borderRadius: 24, maxWidth: '80%', paddingHorizontal: 18, paddingVertical: 12 },
  composer: { paddingHorizontal: 20, paddingTop: 8 },
  empty: { flex: 1, gap: 18, justifyContent: 'center' },
  emptyTitle: {
    color: color.ink,
    fontFamily: font.heavy,
    fontSize: 34,
    letterSpacing: -0.9,
    textAlign: 'center',
  },
  emptyWriting: { justifyContent: 'flex-end' },
  field: {
    alignItems: 'center',
    backgroundColor: color.panel,
    borderRadius: 32,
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
  onItsWay: { opacity: 0.6 },
  openers: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  screen: { backgroundColor: color.ground, flex: 1 },
  send: { width: 46 },
  theirs: { alignSelf: 'flex-start', backgroundColor: color.panel },
  thread: { flex: 1 },
})
