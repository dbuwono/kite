import { StyleSheet, Text, View } from 'react-native'

import type { Person } from '@/features/people/people'
import { color, font } from '@/ui/theme'

export function DiscoverUiStory({ person }: { person: Person }) {
  if (!person.sample) return null
  const { about, answers } = person.sample
  return (
    <View style={styles.box}>
      <View style={styles.part}>
        <Text style={styles.ask}>About {person.name}</Text>
        <Text style={styles.text}>{about}</Text>
      </View>
      {answers.map(({ answer, ask }) => (
        <View key={ask} style={styles.part}>
          <Text style={styles.ask}>{ask}</Text>
          <Text style={styles.text}>{answer}</Text>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  ask: { color: color.muted, fontFamily: font.bold, fontSize: 16 },
  box: { gap: 24, paddingHorizontal: 24, paddingTop: 30 },
  part: { gap: 6 },
  text: { color: color.ink, fontFamily: font.body, fontSize: 19, lineHeight: 27 },
})
