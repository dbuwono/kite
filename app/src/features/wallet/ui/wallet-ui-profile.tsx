import { StyleSheet, Text, View } from 'react-native'

import type { Book } from '@/features/match/util/match-book'
import { you } from '@/features/people/people'
import { color, font } from '@/ui/theme'
import { UiAvatar } from '@/ui/ui-photo'

/** Who you are to other people: your face, and how your chats ended. */
export function WalletUiProfile({ record }: { record: Book['record'] }) {
  const facts = [
    { count: record.keptGoing, name: 'kept going' },
    { count: record.goodbyes, name: record.goodbyes === 1 ? 'goodbye' : 'goodbyes' },
    { count: record.vanished, name: 'vanished' },
  ]
  return (
    <View style={styles.row}>
      <UiAvatar focus={you.focus} size={84} source={you.photo} />
      <View style={styles.text}>
        <Text numberOfLines={1} style={styles.name}>
          {you.name}, {you.age}
        </Text>
        <View style={styles.facts}>
          {facts.map(({ count, name }, index) => (
            <View accessibilityLabel={`${count} ${name}`} accessible key={name} style={index > 0 && styles.next}>
              <Text maxFontSizeMultiplier={1.2} style={styles.count}>
                {count}
              </Text>
              <Text maxFontSizeMultiplier={1.2} style={styles.fact}>
                {name}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  count: { color: color.ink, fontFamily: font.number, fontSize: 21, letterSpacing: -0.4, lineHeight: 26 },
  fact: { color: color.muted, fontFamily: font.body, fontSize: 15, lineHeight: 20 },
  facts: { flexDirection: 'row', gap: 12 },
  name: { color: color.ink, fontFamily: font.heavy, fontSize: 23, letterSpacing: -0.5, lineHeight: 30 },
  next: { borderLeftColor: color.panelPressed, borderLeftWidth: 1, paddingLeft: 12 },
  row: { alignItems: 'center', flexDirection: 'row', gap: 16 },
  text: { flex: 1, gap: 4 },
})
