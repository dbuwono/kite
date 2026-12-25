import { createContext, use, useEffect, useState, type ReactNode } from 'react'
import { AccessibilityInfo, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { Easing, SlideInDown, SlideOutDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { color, font } from './theme'
import { UiGlass } from './ui-glass'
import { UiMiniKite } from './ui-kite'

type Toast = { detail?: string; title: string }

// Long enough to read two short lines.
const STAY_MS = 3600
// The page under it changes first.
const ENTER = SlideInDown.delay(300).duration(420).easing(Easing.out(Easing.cubic))
const LEAVE = SlideOutDown.duration(260).easing(Easing.in(Easing.cubic))
const TAB_BAR = Platform.OS === 'ios' ? 49 : 80

const ToastContext = createContext<((toast: Toast) => void) | null>(null)

/** Shows one short message at a time, above the tab bar, after something is done. A tap sends it away. */
export function UiToastProvider({ children }: { children: ReactNode }) {
  const { bottom } = useSafeAreaInsets()
  const [toast, setToast] = useState<Toast | null>(null)

  useEffect(() => {
    if (!toast) return
    AccessibilityInfo.announceForAccessibility([toast.title, toast.detail].filter(Boolean).join('. '))
    const timer = setTimeout(() => setToast(null), STAY_MS)
    return () => clearTimeout(timer)
  }, [toast])

  return (
    <ToastContext value={setToast}>
      {children}
      <View pointerEvents="box-none" style={[styles.place, { bottom: bottom + TAB_BAR + 12 }]}>
        {toast ? (
          // It slides and never fades: glass inside a see-through view loses its effect.
          <Animated.View entering={ENTER} exiting={LEAVE}>
            <Pressable accessibilityHint="Closes this message" onPress={() => setToast(null)}>
              <UiGlass style={styles.pill} tint="rgba(255,255,255,0.75)">
                <UiMiniKite tint={color.red} />
                <View style={styles.text}>
                  <Text maxFontSizeMultiplier={1.4} style={styles.title}>
                    {toast.title}
                  </Text>
                  {toast.detail ? (
                    <Text maxFontSizeMultiplier={1.4} style={styles.detail}>
                      {toast.detail}
                    </Text>
                  ) : null}
                </View>
              </UiGlass>
            </Pressable>
          </Animated.View>
        ) : null}
      </View>
    </ToastContext>
  )
}

export function useToast() {
  const show = use(ToastContext)
  if (!show) throw new Error('useToast needs a UiToastProvider above it')
  return show
}

const styles = StyleSheet.create({
  detail: { color: color.muted, fontFamily: font.body, fontSize: 15, lineHeight: 20 },
  pill: {
    alignItems: 'center',
    borderRadius: 32,
    flexDirection: 'row',
    gap: 14,
    minHeight: 64,
    paddingLeft: 22,
    paddingRight: 26,
    paddingVertical: 10,
  },
  place: { alignItems: 'center', left: 20, position: 'absolute', right: 20 },
  text: { flexShrink: 1 },
  title: { color: color.ink, fontFamily: font.bold, fontSize: 17, letterSpacing: -0.2, lineHeight: 22 },
})
