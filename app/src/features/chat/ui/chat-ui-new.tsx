import { Pressable, StyleSheet, Text, View } from 'react-native'

import { timeLeft, timeLeftShort } from '@/features/match/util/match-copy'
import type { Person } from '@/features/people/people'
import { color, font } from '@/ui/theme'
import { UiIcon } from '@/ui/ui-icon'
import { UiAvatar } from '@/ui/ui-photo'

type Props = {
  blur: number
  /** They put in their stake, and this is how long you have to join. */
  deadline?: number
  now: number
  onPress: () => void
  person: Person
}

/** You both said yes, and it is your move. */
export function ChatUiNew({ blur, deadline, now, onPress, person }: Props) {
  const line = deadline ? `Put in their stake, ${timeLeftShort({ deadline }, now)}` : 'Say hi first'
  const spoken = deadline ? `Put in their stake. ${timeLeft({ deadline }, now)} to join` : line
  return (
    <Pressable
      accessibilityLabel={`${person.name}. ${spoken}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, !!deadline && styles.invite, pressed && styles.pressed]}
    >
      <UiAvatar blur={blur} focus={person.focus} size={56} source={person.photo} />
      <View style={styles.text}>
        <Text numberOfLines={1} style={styles.name}>
          {person.name}
        </Text>
        <Text numberOfLines={1} style={styles.line}>
          {line}
        </Text>
      </View>
      <View style={styles.go}>
        <UiIcon color={color.white} name="heart" size={20} />
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  go: {
    alignItems: 'center',
    backgroundColor: color.red,
    borderRadius: 20,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  invite: { backgroundColor: color.gold },
  line: { color: color.ink, fontFamily: font.bold, fontSize: 16, lineHeight: 21 },
  name: { color: color.ink, fontFamily: font.heavy, fontSize: 20, letterSpacing: -0.4, lineHeight: 25 },
  pressed: { opacity: 0.7 },
  row: {
    alignItems: 'center',
    backgroundColor: color.panel,
    borderRadius: 28,
    flexDirection: 'row',
    gap: 14,
    marginBottom: 10,
    padding: 12,
    paddingRight: 16,
  },
  text: { flex: 1 },
})
