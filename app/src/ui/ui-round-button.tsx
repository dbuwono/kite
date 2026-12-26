import { Pressable, StyleSheet } from 'react-native'

import { color } from './theme'
import { UiGlass } from './ui-glass'
import { UiIcon, type IconName } from './ui-icon'

export function UiRoundButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" hitSlop={4} onPress={onPress}>
      {({ pressed }) => (
        <UiGlass interactive pressed={pressed} style={styles.round}>
          <UiIcon color={color.ink} name={icon} />
        </UiGlass>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  round: { alignItems: 'center', borderRadius: 23, height: 46, justifyContent: 'center', width: 46 },
})
