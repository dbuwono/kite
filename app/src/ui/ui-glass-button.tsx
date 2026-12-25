import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import { color, font } from './theme'
import { UiIcon, type IconName } from './ui-icon'

type Props = { icon: IconName; label: string; onPress: () => void; title: string; tone?: 'primary' | 'plain' }

const SIZE = 64

const glass = isLiquidGlassAvailable()

/** A round button with its name underneath. Real glass on iOS, which reacts to the finger by itself, and flat elsewhere. */
export function UiGlassButton({ icon, label, onPress, title, tone = 'primary' }: Props) {
  const primary = tone === 'primary'
  const face = <UiIcon color={primary ? color.white : color.ink} name={icon} size={28} />
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" onPress={onPress} style={styles.button}>
      {({ pressed }) => (
        <>
          {glass ? (
            <GlassView
              colorScheme="light"
              isInteractive
              style={styles.circle}
              tintColor={primary ? color.red : undefined}
            >
              {face}
            </GlassView>
          ) : (
            <View style={[styles.circle, primary ? styles.primary : styles.plain, pressed && styles.pressed]}>
              {face}
            </View>
          )}
          <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={styles.title}>
            {title}
          </Text>
        </>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  // As wide as the longer name, so two of these sit evenly around the middle.
  button: { alignItems: 'center', gap: 8, width: 112 },
  circle: { alignItems: 'center', borderRadius: SIZE / 2, height: SIZE, justifyContent: 'center', width: SIZE },
  plain: {
    backgroundColor: color.white,
    borderColor: color.panelPressed,
    borderWidth: 1,
    boxShadow: '0 4px 14px rgba(20,20,20,0.08)',
  },
  pressed: { opacity: 0.7 },
  primary: { backgroundColor: color.red },
  title: { color: color.ink, fontFamily: font.bold, fontSize: 17 },
})
