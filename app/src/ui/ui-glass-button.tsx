import { Pressable, StyleSheet, Text } from 'react-native'

import { color, font } from './theme'
import { UiGlass } from './ui-glass'
import { UiIcon, type IconName } from './ui-icon'

type Props = { icon: IconName; label: string; onPress: () => void; title: string; tone?: 'primary' | 'plain' }

const HEIGHT = 50

/** A glass pill with an icon and a name. */
export function UiGlassButton({ icon, label, onPress, title, tone = 'primary' }: Props) {
  const primary = tone === 'primary'
  const ink = primary ? color.white : color.ink
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" onPress={onPress} style={styles.button}>
      {({ pressed }) => (
        <UiGlass interactive pressed={pressed} style={styles.pill} tint={primary ? color.red : undefined}>
          <UiIcon color={ink} name={icon} size={21} />
          <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={[styles.title, { color: ink }]}>
            {title}
          </Text>
        </UiGlass>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  // Buttons in one row share its width equally.
  button: { flex: 1 },
  pill: {
    alignItems: 'center',
    borderRadius: HEIGHT / 2,
    flexDirection: 'row',
    gap: 7,
    height: HEIGHT,
    justifyContent: 'center',
    // The icon side is a little tighter, so the pair looks centred.
    paddingLeft: 12,
    paddingRight: 16,
  },
  title: { fontFamily: font.bold, fontSize: 18, letterSpacing: -0.2 },
})
