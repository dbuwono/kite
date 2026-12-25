import { StyleSheet, Text, View } from 'react-native'

import type { Person } from '@/features/people/people'
import { color, font } from '@/ui/theme'

/** The longer story under the photo: a few lines about them, then what they answered. */
export function DiscoverUiStory({ person }: { person: Person }) {
  return (
    <View style={styles.box}>
      <View style={styles.part}>
        <Text style={styles.ask}>About {person.name}</Text>
        <Text style={styles.about}>{person.about}</Text>
      </View>
      {person.answers.map(({ answer, ask }) => (
        <View key={ask} style={styles.card}>
          <Text style={styles.ask}>{ask}</Text>
          <Text style={styles.answer}>{answer}</Text>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  about: { color: color.ink, fontFamily: font.body, fontSize: 19, lineHeight: 27 },
  answer: { color: color.ink, fontFamily: font.heavy, fontSize: 26, letterSpacing: -0.6, lineHeight: 31 },
  ask: { color: color.muted, fontFamily: font.bold, fontSize: 16 },
  box: { gap: 12, paddingBottom: 16, paddingHorizontal: 16, paddingTop: 24 },
  card: { backgroundColor: color.white, borderRadius: 26, gap: 8, padding: 20 },
  part: { gap: 8, paddingBottom: 12, paddingHorizontal: 8 },
})
