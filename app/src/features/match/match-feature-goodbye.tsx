import { canSayGoodbye } from '@kite/sdk'
import { Redirect, useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import { personOf } from '@/features/people/people'
import { color, font } from '@/ui/theme'
import { UiButton } from '@/ui/ui-button'
import { UiGlass } from '@/ui/ui-glass'
import { UiIcon } from '@/ui/ui-icon'
import { UiKite } from '@/ui/ui-kite'
import { UiPhoto } from '@/ui/ui-photo'
import { UiScreen } from '@/ui/ui-screen'
import { useToast } from '@/ui/ui-toast'

import { useMatches } from './data-access/match-provider'
import { chatWith, RULE, YOU } from './util/match-book'
import { bothBack } from './util/match-copy'

const NOTES = ['No spark for me, but take care!', 'I met someone. Thank you, truly.', 'I need a break from dating.']

export function MatchFeatureGoodbye({ personId }: { personId: string }) {
  const router = useRouter()
  const toast = useToast()
  const { book, goodbye, now } = useMatches()
  const [note, setNote] = useState(NOTES[0])
  const person = personOf(personId)
  const chat = chatWith(book, personId)
  if (!person || !chat || !canSayGoodbye(chat.match, YOU, now)) return <Redirect href="/chats" />

  const send = () => {
    router.dismissTo('/chats')
    goodbye(personId, note)
    toast({ detail: bothBack(RULE), title: `Goodbye sent to ${person.name}` })
  }

  return (
    <UiScreen
      footer={<UiButton label="Send goodbye" onPress={send} title="Send goodbye" />}
      header={
        <UiButton height={46} label="Back to the chat" onPress={() => router.back()} style={styles.back} tone="plain">
          <UiIcon color={color.ink} name="back" />
        </UiButton>
      }
    >
      <View style={styles.portrait}>
        <UiPhoto alt={person.name} focus={person.focus} source={person.photo} style={styles.photo} />
        <View style={styles.kite}>
          <UiKite size={78} />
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
    </UiScreen>
  )
}

const styles = StyleSheet.create({
  back: { width: 46 },
  detail: { color: color.muted, fontFamily: font.body, fontSize: 18, marginTop: 8, textAlign: 'center' },
  kite: { position: 'absolute', right: -44, top: -10 },
  note: {
    alignItems: 'center',
    borderRadius: 29,
    justifyContent: 'center',
    minHeight: 58,
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  noteText: { color: color.ink, fontFamily: font.bold, fontSize: 17, textAlign: 'center' },
  noteTextChosen: { color: color.white },
  notes: { gap: 10, marginTop: 26, paddingHorizontal: 24 },
  photo: { borderRadius: 30, height: 190, transform: [{ rotate: '-6deg' }], width: 150 },
  portrait: { alignSelf: 'center', marginTop: 14 },
  title: {
    color: color.ink,
    fontFamily: font.heavy,
    fontSize: 42,
    letterSpacing: -1.2,
    marginTop: 26,
    textAlign: 'center',
  },
})
