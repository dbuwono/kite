import { Redirect, useRouter } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { personOf } from '@/features/people/people'
import { useMe } from '@/features/profile/data-access/profile-provider'
import { color, font } from '@/ui/theme'
import { UiButton } from '@/ui/ui-button'
import { UiIcon } from '@/ui/ui-icon'
import { UiPhotoPair } from '@/ui/ui-photo-pair'
import { UiScreen } from '@/ui/ui-screen'

import { useMatches } from './data-access/match-provider'
import { MatchUiBurst } from './ui/match-ui-burst'
import { MatchUiPair } from './ui/match-ui-pair'
import { AT } from './ui/match-ui-timing'
import { MatchUiTitle } from './ui/match-ui-title'
import { chatWith, RULE, usdc } from './util/match-book'
import { matchTerms } from './util/match-copy'

// Where Lilt sits on the page: below the header, in the middle of the two photos.
const HEADER = 60
const KITE_CENTER = 200

export function MatchFeatureMatched({ personId }: { personId: string }) {
  const router = useRouter()
  const me = useMe()
  const insets = useSafeAreaInsets()
  const still = useReducedMotion()
  const { blurOf, book, joinMatch } = useMatches()
  const person = personOf(personId)
  if (!person) return <Redirect href="/" />
  if (chatWith(book, personId)) return <Redirect href={{ pathname: '/chat/[id]', params: { id: personId } }} />

  const enough = book.balance >= RULE.stake
  const left = { alt: person.name, blur: blurOf(personId), focus: person.focus, source: person.photo }
  const right = { alt: 'You', ...me.face }
  const label = `Put in ${usdc(RULE.stake)} USDC`

  return (
    <View style={styles.page}>
      <UiScreen
        footer={
          enough ? (
            <UiButton label={label} onPress={() => joinMatch(personId)} title={label} />
          ) : (
            <UiButton label="Deposit USDC" onPress={() => router.dismissTo('/you')} title="Deposit USDC" />
          )
        }
        header={
          <UiButton height={46} label="Not now" onPress={() => router.back()} style={styles.close} tone="plain">
            <UiIcon color={color.ink} name="close" />
          </UiButton>
        }
      >
        {still ? <UiPhotoPair left={left} right={right} /> : <MatchUiPair left={left} right={right} />}
        <MatchUiTitle still={still}>You matched!</MatchUiTitle>
        <Animated.Text entering={still ? undefined : FadeInDown.delay(AT.terms).duration(350)} style={styles.terms}>
          {matchTerms(RULE, person.name)}
        </Animated.Text>
        {enough ? null : <Text style={styles.short}>You have {usdc(book.balance)} USDC right now.</Text>}
      </UiScreen>
      {still ? null : <MatchUiBurst top={insets.top + HEADER + KITE_CENTER} />}
    </View>
  )
}

const styles = StyleSheet.create({
  close: { width: 46 },
  page: { flex: 1 },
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
})
