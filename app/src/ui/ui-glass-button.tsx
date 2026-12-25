import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import { color, font } from './theme'
import { UiIcon, type IconName } from './ui-icon'

type Props = { icon: IconName; label: string; onPress: () => void; title: string; tone?: 'primary' | 'plain' }

const HEIGHT = 50

const glass = isLiquidGlassAvailable()

/** A pill with an icon and a name. Real glass on iOS, which reacts to the finger by itself, and flat elsewhere. */
export function UiGlassButton({ icon, label, onPress, title, tone = 'primary' }: Props) {
  const primary = tone === 'primary'
  const ink = primary ? color.white : color.ink
  const face = (
    <>
      <UiIcon color={ink} name={icon} size={21} />
      <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={[styles.title, { color: ink }]}>
        {title}
      </Text>
    </>
  )
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" onPress={onPress} style={styles.button}>
      {({ pressed }) =>
        glass ? (
          <GlassView colorScheme="light" isInteractive style={styles.pill} tintColor={primary ? color.red : undefined}>
            {face}
          </GlassView>
        ) : (
          <View style={[styles.pill, primary ? styles.primary : styles.plain, pressed && styles.pressed]}>{face}</View>
        )
      }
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
  plain: {
    backgroundColor: color.white,
    borderColor: color.panelPressed,
    borderWidth: 1,
    boxShadow: '0 4px 14px rgba(20,20,20,0.08)',
  },
  pressed: { opacity: 0.7 },
  primary: { backgroundColor: color.red },
  title: { fontFamily: font.bold, fontSize: 18, letterSpacing: -0.2 },
})
