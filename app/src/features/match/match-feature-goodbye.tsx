import { canSayGoodbye } from '@kite/sdk'
import { Redirect, useRouter } from 'expo-router'
import { useState } from 'react'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { personOf } from '@/features/people/people'
import { color, font } from '@/ui/theme'
import { UiButton } from '@/ui/ui-button'
import { UiGlass } from '@/ui/ui-glass'
import { UiKite } from '@/ui/ui-kite'
import { UiAvatar } from '@/ui/ui-photo'
import { useToast } from '@/ui/ui-toast'

import { useMatches } from './data-access/match-provider'
import { chatWith, RULE, YOU } from './util/match-book'
import { bothBack } from './util/match-copy'

const NOTES = ['No spark for me, but take care!', 'I met someone. Thank you, truly.', 'I need a break from dating.']

/** Asks which last words to send, in a sheet over the chat it ends. The sheet is as tall as this. */
export function MatchFeatureGoodbye({ personId }: { personId: string }) {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const toast = useToast()
  const { blurOf, book, goodbye, now } = useMatches()
  const [note, setNote] = useState(NOTES[0])
  const person = personOf(personId)
  const chat = chatWith(book, personId)
  if (!person || !chat || !canSayGoodbye(chat.match, YOU, now)) return <Redirect href="/chats" />

  const send = () => {
    router.dismissTo('/chats')
    goodbye(personId, note, () => toast({ detail: bothBack(RULE), title: `Goodbye sent to ${person.name}` }))
  }

  return (
    // The iOS sheet already keeps clear of the bottom of the screen.
    <View style={[styles.sheet, { paddingBottom: Platform.OS === 'ios' ? 0 : insets.bottom + 20 }]}>
      <View style={styles.portrait}>
        <UiAvatar blur={blurOf(personId)} focus={person.focus} size={84} source={person.photo} />
        <View style={styles.kite}>
          <UiKite size={42} />
        </View>
      </View>
      <Text accessibilityRole="header" style={styles.title}>
        Let go kindly
      </Text>
      <Text style={styles.detail}>{bothBack(RULE)}</Text>
      <View accessibilityRole="radiogroup" style={styles.notes}>
        {NOTES.map((text) => {
          const chosen = text === note
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: chosen }}
              key={text}
              onPress={() => setNote(text)}
            >
              {({ pressed }) => (
                <UiGlass interactive pressed={pressed} style={styles.note} tint={chosen ? color.ink : undefined}>
                  <Text style={[styles.noteText, chosen && styles.noteTextChosen]}>{text}</Text>
                </UiGlass>
              )}
            </Pressable>
          )
        })}
      </View>
      <UiButton label="Send goodbye" onPress={send} style={styles.send} title="Send goodbye" />
    </View>
  )
}

const styles = StyleSheet.create({
  detail: { color: color.muted, fontFamily: font.body, fontSize: 17, marginTop: 4, textAlign: 'center' },
  kite: { position: 'absolute', right: -26, top: -8 },
  note: {
    alignItems: 'center',
    borderRadius: 26,
    justifyContent: 'center',
    minHeight: 52,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  noteText: { color: color.ink, fontFamily: font.bold, fontSize: 16, textAlign: 'center' },
  noteTextChosen: { color: color.white },
  notes: { gap: 10, marginTop: 20 },
  portrait: { alignSelf: 'center' },
  send: { marginTop: 22 },
  sheet: { paddingHorizontal: 24, paddingTop: 36 },
  title: {
    color: color.ink,
    fontFamily: font.heavy,
    fontSize: 30,
    letterSpacing: -0.8,
    marginTop: 14,
    textAlign: 'center',
  },
})
