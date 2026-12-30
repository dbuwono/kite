import { canSayGoodbye } from '@kite/sdk'
import { Redirect, useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { usePeople } from '@/features/people/data-access/people-provider'
import { color, font } from '@/ui/theme'
import { UiButton } from '@/ui/ui-button'
import { UiGlass } from '@/ui/ui-glass'
import { UiKite } from '@/ui/ui-kite'
import { UiAvatar } from '@/ui/ui-photo'
import { useToast } from '@/ui/ui-toast'

import { useMatches } from './data-access/match-provider'
import { chatWith, YOU } from './util/match-book'
import { bothBack, onItsWayBack } from './util/match-copy'

const NOTES = [
  'No spark for me, but take care!',
  'I met someone. Thank you, truly.',
  'I need a break from dating. Take care!',
]

/** The sheet is only as tall as this content. */
export function MatchFeatureGoodbye({ personId }: { personId: string }) {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const toast = useToast()
  const { blurOf, book, goodbye, now, rule } = useMatches()
  const { personOf } = usePeople()
  const [note, setNote] = useState(NOTES[0])
  const [step, setStep] = useState<'choosing' | 'sending' | 'sent'>('choosing')
  const [problem, setProblem] = useState<string | null>(null)
  const open = useRef(true)
  useEffect(
    () => () => {
      open.current = false
    },
    [],
  )
  const person = personOf(personId)
  const chat = chatWith(book, personId)
  // Once sent the match is closed, which would otherwise read as "nothing to say goodbye to".
  if (!person || !chat || (step === 'choosing' && !canSayGoodbye(chat.match, YOU, now)))
    return <Redirect href="/chats" />

  // The sheet stays until the goodbye is on the chain, so the person sees it happen and a refusal has somewhere to show.
  const send = async () => {
    if (step !== 'choosing') return
    setStep('sending')
    setProblem(null)
    const wrong = await goodbye(personId, note)
    // Swiped away while it was sending: the answer still has to reach the person, wherever they are now.
    if (!open.current)
      return wrong
        ? toast({ detail: wrong, title: 'Your goodbye did not go through' })
        : toast({ detail: bothBack(rule), title: `Goodbye sent to ${person.name}` })
    if (wrong) {
      setStep('choosing')
      return setProblem(wrong)
    }
    setStep('sent')
  }
  const sent = step === 'sent'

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
        {sent ? `Goodbye sent to ${person.name}` : 'Let go kindly'}
      </Text>
      <Text accessibilityLiveRegion="polite" style={[styles.detail, !!problem && styles.problem]}>
        {problem ?? (sent ? onItsWayBack(rule) : bothBack(rule))}
      </Text>
      <View accessibilityRole="radiogroup" style={styles.notes}>
        {NOTES.map((text) => {
          const chosen = text === note
          if (sent && !chosen) return null
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: chosen, disabled: step !== 'choosing' }}
              disabled={step !== 'choosing'}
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
      {sent ? (
        <UiButton label="Done" onPress={() => router.dismissTo('/chats')} style={styles.send} title="Done" />
      ) : (
        <UiButton
          disabled={step === 'sending'}
          label="Send goodbye"
          onPress={send}
          style={styles.send}
          title={step === 'sending' ? 'Sending…' : 'Send goodbye'}
        />
      )}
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
  problem: { color: color.redShade },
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
