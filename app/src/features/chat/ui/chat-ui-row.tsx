import type { Rule } from '@kite/sdk'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import { canWrite, holdsStake, usdc, YOU, type Chat } from '@/features/match/util/match-book'
import { closedLine, timeLeft, timeLeftShort } from '@/features/match/util/match-copy'
import type { Person } from '@/features/people/people'
import { color, font } from '@/ui/theme'
import { UiAvatar } from '@/ui/ui-photo'

import { preview } from '../util/preview'

type Props = {
  blur: number
  chat: Chat
  last: boolean
  now: number
  onPress: () => void
  person: Person
  rule: Rule
  /** A message of yours is on its way to them. */
  sending: boolean
}

export function ChatUiRow({ blur, chat, last, now, onPress, person, rule, sending }: Props) {
  const waiting = chat.match.state === 'waiting'
  const open = holdsStake(chat.match)
  const running = waiting ? now <= chat.match.deadline : canWrite(chat.match, now)
  const yourTurn = running && !waiting && chat.match.turn === YOU
  const line = preview(chat, person.name, !person.sample, sending)
  const lost = chat.match.state === 'forfeited' && chat.match.turn === YOU
  const won = chat.match.state === 'forfeited' && !lost
  const stake = usdc(rule.stake)
  const status = open
    ? running
      ? waiting
        ? timeLeft(chat.match, now)
        : `${yourTurn ? 'Your turn' : `${person.name}'s turn`}, ${timeLeft(chat.match, now)}`
      : 'Time ran out'
    : closedLine(chat.match, rule, person.name)
  return (
    <Pressable
      accessibilityLabel={`${person.name}. ${line}. ${status}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, !last && styles.divider, pressed && styles.pressed]}
    >
      <UiAvatar blur={blur} focus={person.focus} size={56} source={person.photo} />
      <View style={styles.text}>
        <Text numberOfLines={1} style={styles.name}>
          {person.name}
        </Text>
        <Text numberOfLines={1} style={[styles.line, yourTurn && styles.lineTurn]}>
          {line}
        </Text>
      </View>
      <View style={styles.side}>
        <Text
          maxFontSizeMultiplier={1.4}
          style={[
            styles.amount,
            yourTurn && styles.amountTurn,
            won && styles.amountWon,
            !open && !lost && !won && styles.amountBack,
          ]}
        >
          {/* Your own money coming back is not a gain, so only a stake you won carries a plus. */}
          {open
            ? running
              ? timeLeftShort(chat.match, now)
              : 'Time ran out'
            : lost
              ? `−$${stake}`
              : won
                ? `+$${stake}`
                : `$${stake} back`}
        </Text>
        {yourTurn ? <View style={styles.dot} /> : null}
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  amount: { color: color.ink, fontFamily: font.number, fontSize: 17 },
  amountBack: { color: color.muted },
  amountTurn: { color: color.red },
  amountWon: { color: color.green },
  divider: { borderBottomColor: color.panelPressed, borderBottomWidth: 1 },
  dot: { backgroundColor: color.red, borderRadius: 5, height: 10, width: 10 },
  line: { color: color.muted, fontFamily: font.body, fontSize: 16, lineHeight: 21 },
  lineTurn: { color: color.ink, fontFamily: font.bold },
  name: { color: color.ink, fontFamily: font.heavy, fontSize: 20, letterSpacing: -0.4, lineHeight: 25 },
  pressed: { opacity: 0.6 },
  row: { alignItems: 'center', flexDirection: 'row', gap: 14, paddingVertical: 13 },
  side: { alignItems: 'flex-end', gap: 6 },
  text: { flex: 1 },
})
