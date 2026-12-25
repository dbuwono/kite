import { payout } from '@kite/sdk'
import { Redirect, useRouter } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'

import { personOf } from '@/features/people/people'
import { useMe } from '@/features/profile/data-access/profile-provider'
import { color, font } from '@/ui/theme'
import { UiButton } from '@/ui/ui-button'
import { UiIcon } from '@/ui/ui-icon'
import { UiPhotoPair } from '@/ui/ui-photo-pair'
import { UiScreen } from '@/ui/ui-screen'

import { useMatches } from './data-access/match-provider'
import { chatWith, RULE, usdc, YOU } from './util/match-book'

/** The other person went silent, so both stakes are yours. */
export function MatchFeatureVanished({ personId }: { personId: string }) {
  const router = useRouter()
  const me = useMe()
  const { blurOf, book } = useMatches()
  const person = personOf(personId)
  const chat = chatWith(book, personId)
  if (!person || !chat || chat.match.state !== 'forfeited' || chat.match.turn === YOU) return <Redirect href="/chats" />

  return (
    <UiScreen
      footer={<UiButton label="Meet someone new" onPress={() => router.dismissTo('/')} title="Meet someone new" />}
      header={
        <UiButton height={46} label="Close" onPress={() => router.back()} style={styles.close} tone="plain">
          <UiIcon color={color.ink} name="close" />
        </UiButton>
      }
    >
      <UiPhotoPair
        left={{ alt: 'You', ...me.face }}
        right={{ alt: person.name, blur: blurOf(personId), dim: true, focus: person.focus, source: person.photo }}
      />
      <Text accessibilityRole="header" style={styles.title}>
        {person.name} went quiet
      </Text>
      <View style={styles.amount}>
        <Text style={styles.number}>+{usdc(payout(chat.match, RULE)[YOU])}</Text>
        <Text style={styles.unit}>USDC</Text>
      </View>
      <Text style={styles.detail}>
        Your {usdc(RULE.stake)} came back,{'\n'}plus the {usdc(RULE.stake)} {person.name} left behind.
      </Text>
    </UiScreen>
  )
}

const styles = StyleSheet.create({
  amount: { alignItems: 'baseline', flexDirection: 'row', gap: 8, justifyContent: 'center' },
  close: { width: 46 },
  detail: { color: color.muted, fontFamily: font.body, fontSize: 18, lineHeight: 25, textAlign: 'center' },
  number: { color: color.ink, fontFamily: font.number, fontSize: 72, letterSpacing: -2, lineHeight: 88 },
  title: {
    color: color.ink,
    fontFamily: font.heavy,
    fontSize: 27,
    letterSpacing: -0.6,
    marginTop: 26,
    textAlign: 'center',
  },
  unit: { color: color.ink, fontFamily: font.number, fontSize: 31, letterSpacing: -0.6 },
})
