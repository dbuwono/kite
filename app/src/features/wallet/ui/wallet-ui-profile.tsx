import { SymbolView } from 'expo-symbols'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import type { Book } from '@/features/match/util/match-book'
import { useMe } from '@/features/profile/data-access/profile-provider'
import { color, font } from '@/ui/theme'
import { UiAvatar } from '@/ui/ui-photo'

/** Who you are to other people: your face, and how your chats ended. Your name opens your card. */
export function WalletUiProfile({ onEdit, record }: { onEdit: () => void; record: Book['record'] }) {
  const me = useMe()
  const facts = [
    { count: record.keptGoing, name: 'kept going' },
    { count: record.goodbyes, name: record.goodbyes === 1 ? 'goodbye' : 'goodbyes' },
    { count: record.vanished, name: 'vanished' },
  ]
  return (
    <View style={styles.row}>
      <Pressable accessible={false} importantForAccessibility="no" onPress={onEdit}>
        <UiAvatar {...me.face} size={84} />
      </Pressable>
      <View style={styles.text}>
        <Pressable
          accessibilityLabel={`${me.name}, ${me.age}. Edit your card`}
          accessibilityRole="button"
          hitSlop={8}
          onPress={onEdit}
          style={({ pressed }) => [styles.edit, pressed && styles.pressed]}
        >
          <Text numberOfLines={1} style={styles.name}>
            {me.name}
          </Text>
          <Text style={[styles.name, styles.age]}>, {me.age}</Text>
          <SymbolView name={{ android: 'edit', ios: 'pencil' }} size={20} tintColor={color.muted} weight="bold" />
        </Pressable>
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
  age: { flexShrink: 0, marginRight: 8 },
  edit: { alignItems: 'center', alignSelf: 'flex-start', flexDirection: 'row', maxWidth: '100%' },
  name: { color: color.ink, flexShrink: 1, fontFamily: font.heavy, fontSize: 23, letterSpacing: -0.5, lineHeight: 30 },
  next: { borderLeftColor: color.panelPressed, borderLeftWidth: 1, paddingLeft: 12 },
  pressed: { opacity: 0.6 },
  row: { alignItems: 'center', flexDirection: 'row', gap: 16 },
  text: { flex: 1, gap: 10 },
})
