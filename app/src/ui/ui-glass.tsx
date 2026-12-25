import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect'
import type { ReactNode } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'

import { color } from './theme'

type Props = {
  children?: ReactNode
  /** For glass that lies on ink. */
  dark?: boolean
  /** Reacts to the finger by itself, for glass that is a button. */
  interactive?: boolean
  /** Dims the flat version, which cannot react by itself. */
  pressed?: boolean
  style?: StyleProp<ViewStyle>
  tint?: string
}

const glass = isLiquidGlassAvailable()

/** Real glass on iOS, like the tab bar, and a white or coloured surface with a soft shadow elsewhere. */
export function UiGlass({ children, dark, interactive, pressed, style, tint }: Props) {
  return glass ? (
    <GlassView colorScheme={dark ? 'dark' : 'light'} isInteractive={interactive} style={style} tintColor={tint}>
      {children}
    </GlassView>
  ) : (
    <View
      style={[style, tint ? { backgroundColor: tint } : dark ? styles.dark : styles.plain, pressed && styles.pressed]}
    >
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  dark: { backgroundColor: color.inkRaised, borderColor: color.inkLine, borderWidth: 1 },
  plain: {
    backgroundColor: color.white,
    borderColor: color.panelPressed,
    borderWidth: 1,
    boxShadow: '0 4px 14px rgba(20,20,20,0.08)',
  },
  pressed: { opacity: 0.7 },
})
