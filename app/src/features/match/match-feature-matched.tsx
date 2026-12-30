import { Redirect, useRouter } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { usePeople } from '@/features/people/data-access/people-provider'
import { useMe } from '@/features/profile/data-access/profile-provider'
import { color, font } from '@/ui/theme'
import { UiButton } from '@/ui/ui-button'
import { UiPhotoPair } from '@/ui/ui-photo-pair'
import { UiRoundButton } from '@/ui/ui-round-button'
import { UiScreen } from '@/ui/ui-screen'

import { useMatches } from './data-access/match-provider'
import { MatchUiBurst } from './ui/match-ui-burst'
import { MatchUiPair } from './ui/match-ui-pair'
import { AT } from './ui/match-ui-timing'
import { MatchUiTitle } from './ui/match-ui-title'
import { chatWith, holdsStake, usdc } from './util/match-book'
import { matchTerms } from './util/match-copy'

// Where Lilt sits on the page: below the header, in the middle of the two photos.
const HEADER = 60
const KITE_CENTER = 200

export function MatchFeatureMatched({ personId }: { personId: string }) {
  const router = useRouter()
  const me = useMe()
  const insets = useSafeAreaInsets()
  const still = useReducedMotion()
  const { adding, addTestMoney, blurOf, book, invites, joining, joinMatch, real, rule, ruleKnown } = useMatches()
  const { personOf } = usePeople()
  const person = personOf(personId)
  if (!person) return <Redirect href="/" />
  // Someone from an older chat can ask again.
  const chat = chatWith(book, personId)
  if (chat && (holdsStake(chat.match) || !invites.some((i) => i.personId === personId)))
    return <Redirect href={{ pathname: '/chat/[id]', params: { id: personId } }} />

  // While the stake goes in, the balance drops before the chat shows up.
  const enough = joining || !ruleKnown || book.balance >= rule.stake
  const left = { alt: person.name, blur: blurOf(personId), focus: person.focus, source: person.photo }
  const right = { alt: 'You', ...me.face }
  const stake = usdc(rule.stake)
  const label = joining ? `Putting in your $${stake}…` : `Say hi to ${person.name}${ruleKnown ? ` · $${stake}` : ''}`

  return (
    <View style={styles.page}>
      <UiScreen
        footer={
          enough ? (
            <UiButton
              disabled={joining || !ruleKnown}
              label={label}
              onPress={() => joinMatch(personId)}
              title={label}
            />
          ) : real === false ? (
            <UiButton
              disabled={adding}
              label="Get free test money"
              onPress={() => addTestMoney(() => undefined)}
              title={adding ? 'One moment…' : 'Get free test money'}
            />
          ) : (
            // The sheet opens over this page: once the money is in, the button above takes its place by itself.
            <UiButton label="Add money to say hi" onPress={() => router.push('/deposit')} title="Add money to say hi" />
          )
        }
        // Closing mid-way would let the money go in with nothing on screen to say so.
        header={joining ? undefined : <UiRoundButton icon="close" label="Not now" onPress={() => router.back()} />}
      >
        {still ? <UiPhotoPair left={left} right={right} /> : <MatchUiPair left={left} right={right} />}
        <MatchUiTitle still={still}>You matched!</MatchUiTitle>
        <Animated.Text entering={still ? undefined : FadeInDown.delay(AT.terms).duration(350)} style={styles.terms}>
          {/* The phone cannot read what it signs, so the amount is only shown once it is the contract's own. */}
          {ruleKnown ? matchTerms(rule, person.name) : 'One moment…'}
        </Animated.Text>
        {real === false && enough && !joining ? <Text style={styles.test}>This is test money.</Text> : null}
        {joining ? <Text style={styles.short}>This takes a few seconds.</Text> : null}
        {enough || !ruleKnown ? null : (
          <Text style={styles.short}>
            You need ${stake} to say hi. You have ${usdc(book.balance)}.
          </Text>
        )}
      </UiScreen>
      {still ? null : <MatchUiBurst top={insets.top + HEADER + KITE_CENTER} />}
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  short: { color: color.redShade, fontFamily: font.bold, fontSize: 17, marginTop: 14, textAlign: 'center' },
  test: { color: color.muted, fontFamily: font.bold, fontSize: 17, marginTop: 14, textAlign: 'center' },
  terms: {
    color: color.muted,
    fontFamily: font.body,
    fontSize: 18,
    lineHeight: 25,
    marginTop: 12,
    paddingHorizontal: 24,
    textAlign: 'center',
  },
})
