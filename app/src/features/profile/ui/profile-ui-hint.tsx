import { StyleSheet, Text, View } from 'react-native'
import Animated from 'react-native-reanimated'

import { color, font } from '@/ui/theme'
import { UiKite } from '@/ui/ui-kite'

import { ADULT, PARTS, tooYoung, unfinished, type Draft, type Part } from '../util/profile'

const ASK: Record<Part, string> = {
  photo: 'Add a photo of your face',
  name: 'What is your first name?',
  age: 'How old are you?',
  bio: 'Write one line about you',
}

/** Lilt tells you what to fill in now, and a mark turns red for every part that is done. */
export function ProfileUiHint({ active, draft }: { active: Part | null; draft: Draft }) {
  const left = unfinished(draft)
  const part = active ?? left[0]
  const young = tooYoung(draft.age)
  const text = young ? `You need to be ${ADULT} or older` : part ? ASK[part] : 'Looks good, you are ready'
  return (
    <View
      accessibilityLabel={`${text}. ${PARTS.length - left.length} of ${PARTS.length} done`}
      accessibilityLiveRegion="polite"
      accessible
      style={styles.row}
    >
      <UiKite size={28} />
      <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={[styles.text, young && styles.young]}>
        {text}
      </Text>
      <View style={styles.marks}>
        {PARTS.map((each) => (
          <Animated.View key={each} style={[styles.mark, tint, !left.includes(each) && styles.done]} />
        ))}
      </View>
    </View>
  )
}

// Kept out of the style sheet, whose types do not know transitions.
const tint = { transitionDuration: 250, transitionProperty: 'backgroundColor' } as const

const styles = StyleSheet.create({
  done: { backgroundColor: color.red },
  mark: {
    backgroundColor: color.panelShade,
    borderRadius: 2.5,
    height: 5,
    width: 16,
  },
  marks: { flexDirection: 'row', gap: 4 },
  row: { alignItems: 'center', flexDirection: 'row', gap: 8, height: 44, paddingHorizontal: 24 },
  text: { color: color.ink, flex: 1, fontFamily: font.bold, fontSize: 17 },
  young: { color: color.redShade },
})
