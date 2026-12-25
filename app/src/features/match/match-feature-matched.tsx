import { Redirect, useRouter } from 'expo-router'
import { StyleSheet, Text } from 'react-native'

import { personOf, you } from '@/features/people/people'
import { color, font } from '@/ui/theme'
import { UiButton } from '@/ui/ui-button'
import { UiIcon } from '@/ui/ui-icon'
import { UiPhotoPair } from '@/ui/ui-photo-pair'
import { UiScreen } from '@/ui/ui-screen'

import { useMatches } from './data-access/match-provider'
import { chatWith, RULE, usdc } from './util/match-book'
import { matchTerms } from './util/match-copy'

export function MatchFeatureMatched({ personId }: { personId: string }) {
  const router = useRouter()
  const { book, joinMatch } = useMatches()
  const person = personOf(personId)
  if (!person) return <Redirect href="/" />
  if (chatWith(book, personId)) return <Redirect href={{ pathname: '/chat/[id]', params: { id: personId } }} />

  const enough = book.balance >= RULE.stake
  const label = `Put in ${usdc(RULE.stake)} USDC`

  return (
    <UiScreen
      footer={
        enough ? (
          <UiButton height={68} label={label} onPress={() => joinMatch(personId)} title={label} />
        ) : (
          <UiButton height={68} label="Add USDC" onPress={() => router.dismissTo('/you')} title="Add USDC" />
        )
      }
      header={
        <UiButton height={46} label="Not now" onPress={() => router.back()} style={styles.close} tone="plain">
          <UiIcon color={color.ink} name="close" />
        </UiButton>
      }
    >
      <UiPhotoPair
        left={{ alt: person.name, focus: person.focus, source: person.photo }}
        right={{ alt: 'You', focus: you.focus, source: you.photo }}
      />
      <Text accessibilityRole="header" style={styles.title}>
        You matched!
      </Text>
      <Text style={styles.terms}>{matchTerms(RULE, person.name)}</Text>
      {enough ? null : <Text style={styles.short}>You have {usdc(book.balance)} USDC right now.</Text>}
    </UiScreen>
  )
}

const styles = StyleSheet.create({
  close: { width: 46 },
  short: { color: color.redShade, fontFamily: font.bold, fontSize: 17, marginTop: 14, textAlign: 'center' },
  terms: {
    color: color.muted,
    fontFamily: font.body,
    fontSize: 18,
    lineHeight: 25,
    marginTop: 12,
    paddingHorizontal: 24,
    textAlign: 'center',
  },
  title: {
    color: color.ink,
    fontFamily: font.heavy,
    fontSize: 46,
    letterSpacing: -1.4,
    marginTop: 34,
    textAlign: 'center',
  },
})
