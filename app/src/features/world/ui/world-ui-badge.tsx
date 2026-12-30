import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, Text } from 'react-native'

import { color, font } from '@/ui/theme'

import { useWorld } from '../world-provider'

/** Beside the name of a page, for as long as the people and the money are not real. */
export function WorldUiBadge() {
  const router = useRouter()
  const { world } = useWorld()
  if (world !== 'demo') return null
  return (
    <Pressable
      accessibilityHint="Says what is not real, and lets you switch"
      accessibilityLabel="Demo"
      accessibilityRole="button"
      hitSlop={12}
      onPress={() => router.push('/world')}
      style={({ pressed }) => [styles.badge, pressed && styles.pressed]}
    >
      <Text maxFontSizeMultiplier={1.2} style={styles.text}>
        Demo
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  badge: { backgroundColor: color.gold, borderRadius: 13, height: 26, justifyContent: 'center', paddingHorizontal: 10 },
  pressed: { opacity: 0.7 },
  text: { color: color.ink, fontFamily: font.bold, fontSize: 14 },
})
