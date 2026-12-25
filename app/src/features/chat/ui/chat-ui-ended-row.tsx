import { Pressable, StyleSheet, Text, View } from 'react-native'

import { usdc, type Chat } from '@/features/match/util/match-book'
import type { Person } from '@/features/people/people'
import { color, font } from '@/ui/theme'
import { UiAvatar } from '@/ui/ui-photo'

import { preview } from '../util/preview'

type Props = { amount: bigint; chat: Chat; onPress: () => void; person: Person; won: boolean }

/** A closed chat and what came back. Gold when the other person's stake came too. */
export function ChatUiEndedRow({ amount, chat, onPress, person, won }: Props) {
  const line = preview(chat, person.name)
  return (
    <Pressable
      accessibilityLabel={`${person.name}. ${line}. ${usdc(amount)} USDC came back`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <UiAvatar focus={person.focus} size={54} source={person.photo} />
      <View style={styles.text}>
        <Text style={styles.name}>{person.name}</Text>
        <Text numberOfLines={1} style={styles.line}>
          {line}
        </Text>
      </View>
      <View style={[styles.amount, won && styles.won]}>
        <Text style={styles.number}>+{usdc(amount)}</Text>
        <Text style={styles.unit}>USDC</Text>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  amount: {
    alignItems: 'baseline',
    backgroundColor: color.panel,
    borderRadius: 20,
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  line: { color: color.muted, fontFamily: font.body, fontSize: 16 },
  name: { color: color.ink, fontFamily: font.bold, fontSize: 18 },
  number: { color: color.ink, fontFamily: font.heavy, fontSize: 19 },
  pressed: { opacity: 0.6 },
  row: { alignItems: 'center', flexDirection: 'row', gap: 14, paddingVertical: 9 },
  text: { flex: 1 },
  unit: { color: color.ink, fontFamily: font.bold, fontSize: 13 },
  won: { backgroundColor: color.gold },
})
