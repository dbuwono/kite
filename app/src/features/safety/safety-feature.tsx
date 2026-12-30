import { Redirect, useRouter } from 'expo-router'
import { useState } from 'react'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { plainWords, saidNo } from '@/features/chain/words'
import { useMatches } from '@/features/match/data-access/match-provider'
import { chatWith, usdc } from '@/features/match/util/match-book'
import { usePeople } from '@/features/people/data-access/people-provider'
import { color, font, screenTitle } from '@/ui/theme'
import { UiButton } from '@/ui/ui-button'
import { UiGlass } from '@/ui/ui-glass'
import { useToast } from '@/ui/ui-toast'

const REASONS = ['Fake profile', 'Rude or threatening', 'Spam or scam', 'Looks under 18']

/** Reporting always blocks as well: nobody should have to meet that person again while we look. */
export function SafetyFeature({ personId }: { personId: string }) {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const toast = useToast()
  const { block, personOf, report } = usePeople()
  const { book, goodbye, rule } = useMatches()
  const [reason, setReason] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Kept, because after the block there is nobody by that name any more.
  const [name] = useState(() => personOf(personId)?.name)
  const [problem, setProblem] = useState<string | null>(null)
  if (!name) return <Redirect href="/" />

  const chat = chatWith(book, personId)
  const open = chat?.match.state === 'open'
  const waiting = chat?.match.state === 'waiting'

  const send = async () => {
    setBusy(true)
    setProblem(null)
    let unsaid: string | null = null
    try {
      if (reason)
        // Someone who left cannot be reported any more, but blocking and the goodbye still have to happen.
        unsaid = await report(personId, reason).then(
          () => null,
          (e) => (saidNo(e) ? plainWords(e) : Promise.reject(e)),
        )
      await block(personId)
    } catch (e) {
      setBusy(false)
      return setProblem(plainWords(e))
    }
    router.dismissTo(chat ? '/chats' : '/')
    toast({
      detail: unsaid ? `The report was not sent. ${unsaid}` : 'You will not see each other again.',
      title: reason && !unsaid ? `${name} was reported` : `${name} was blocked`,
    })
    // After the block, so that being safe never waits for the chain.
    const wrong = open ? await goodbye(personId, '') : null
    if (wrong) toast({ detail: `Open the chat and tap Goodbye to get your $${usdc(rule.stake)} back.`, title: wrong })
  }

  const title = busy ? 'One moment…' : reason ? 'Report and block' : 'Block'
  return (
    <View style={[styles.sheet, { paddingBottom: Platform.OS === 'ios' ? 8 : insets.bottom + 20 }]}>
      <Text accessibilityRole="header" style={[screenTitle, styles.title]}>
        Block {name}?
      </Text>
      <Text accessibilityLiveRegion="polite" style={[styles.detail, !!problem && styles.problem]}>
        {problem ??
          (open
            ? `You will not see each other again. Kite says goodbye for you, and you both get $${usdc(rule.stake)} back.`
            : waiting
              ? `You will not see each other again. Your $${usdc(rule.stake)} comes back when the time to join runs out.`
              : 'You will not see each other again.')}
      </Text>
      <Text style={styles.ask}>Is something wrong? Tell us, and we will look at it.</Text>
      <View accessibilityLabel="What is wrong" accessibilityRole="radiogroup" style={styles.reasons}>
        {REASONS.map((each) => {
          const chosen = each === reason
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: chosen, disabled: busy }}
              disabled={busy}
              key={each}
              onPress={() => setReason(chosen ? null : each)}
            >
              {({ pressed }) => (
                <UiGlass interactive pressed={pressed} style={styles.reason} tint={chosen ? color.ink : undefined}>
                  <Text style={[styles.reasonText, chosen && styles.chosen]}>{each}</Text>
                </UiGlass>
              )}
            </Pressable>
          )
        })}
      </View>
      <UiButton disabled={busy} label={title} onPress={() => void send()} style={styles.send} title={title} />
    </View>
  )
}

const styles = StyleSheet.create({
  ask: { color: color.ink, fontFamily: font.bold, fontSize: 16, marginTop: 20, textAlign: 'center' },
  chosen: { color: color.white },
  detail: {
    color: color.muted,
    fontFamily: font.body,
    fontSize: 17,
    lineHeight: 23,
    marginTop: 6,
    textAlign: 'center',
  },
  problem: { color: color.redShade },
  reason: { alignItems: 'center', borderRadius: 24, justifyContent: 'center', minHeight: 48, paddingHorizontal: 18 },
  reasonText: { color: color.ink, fontFamily: font.bold, fontSize: 16 },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 12 },
  send: { marginTop: 22 },
  sheet: { paddingHorizontal: 24, paddingTop: 34 },
  title: { textAlign: 'center' },
})
