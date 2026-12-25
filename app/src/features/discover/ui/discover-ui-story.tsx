import { StyleSheet, Text, View } from 'react-native'

import type { Person } from '@/features/people/people'
import { color, font } from '@/ui/theme'

/** The longer story under the photo: a few lines about them, then what they answered. */
export function DiscoverUiStory({ person }: { person: Person }) {
  return (
    <View style={styles.box}>
      <View style={styles.part}>
        <Text style={styles.ask}>About {person.name}</Text>
        <Text style={styles.text}>{person.about}</Text>
      </View>
      {person.answers.map(({ answer, ask }) => (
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
