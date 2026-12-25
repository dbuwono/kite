import { Pressable, StyleSheet, Text, View } from 'react-native'

import { YOU, type Chat } from '@/features/match/util/match-book'
import type { Person } from '@/features/people/people'
import { color, font } from '@/ui/theme'
import { UiPhoto } from '@/ui/ui-photo'

import { preview } from '../util/preview'

type Props = { chat: Chat; hours: number; onPress: () => void; person: Person }

/** An open chat. It turns red while the clock is on you. */
export function ChatUiCard({ chat, hours, onPress, person }: Props) {
  const yourTurn = chat.match.turn === YOU
  const line = preview(chat, person.name)
  const turn = yourTurn ? 'Your turn' : `${person.name}'s turn`
  const tint = yourTurn ? color.white : color.ink
  return (
    <Pressable
      accessibilityLabel={`${person.name}. ${line}. ${turn}, ${hours} hours left`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, yourTurn && styles.cardTurn, pressed && styles.pressed]}
    >
      <UiPhoto alt="" focus={person.focus} source={person.photo} style={styles.photo} />
      <View style={styles.text}>
        <Text numberOfLines={1} style={[styles.name, { color: tint }]}>
          {person.name}
        </Text>
        <Text numberOfLines={2} style={[styles.line, yourTurn && styles.lineTurn]}>
          {line}
        </Text>
        <View style={styles.clock}>
          <Text maxFontSizeMultiplier={1.2} style={[styles.hours, { color: tint }]}>
            {hours}h
          </Text>
          <Text numberOfLines={1} style={[styles.turn, { color: tint }]}>
            {turn}
          </Text>
        </View>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: { backgroundColor: color.panel, borderRadius: 34, flexDirection: 'row', gap: 16, minHeight: 168, padding: 10 },
  cardTurn: { backgroundColor: color.red },
  clock: { alignItems: 'baseline', flexDirection: 'row', gap: 8, marginTop: 'auto' },
  hours: { fontFamily: font.heavy, fontSize: 36, letterSpacing: -1, lineHeight: 42 },
  line: { color: color.muted, fontFamily: font.body, fontSize: 17, lineHeight: 22 },
  lineTurn: { color: color.white, fontFamily: font.bold },
  name: { fontFamily: font.heavy, fontSize: 26, letterSpacing: -0.6, lineHeight: 32 },
  photo: { borderRadius: 25, width: 118 },
  pressed: { transform: [{ scale: 0.98 }] },
  text: { flex: 1, paddingRight: 8, paddingVertical: 6 },
  turn: { flexShrink: 1, fontFamily: font.bold, fontSize: 16 },
})
