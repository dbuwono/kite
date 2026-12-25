import type { ReactNode } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { color } from './theme'

type Props = { children: ReactNode; footer: ReactNode; onClose: () => void }

/** A card in the middle of a dimmed screen. For a route shown as a see-through modal. A tap outside closes it. */
export function UiDialog({ children, footer, onClose }: Props) {
  const { bottom, top } = useSafeAreaInsets()
  return (
    <View style={[styles.screen, { paddingBottom: bottom + 12, paddingTop: top + 12 }]}>
      {/* Screen readers close it with their own gesture or with a button in the card. */}
      <Pressable accessible={false} onPress={onClose} style={styles.shade} />
      <View accessibilityViewIsModal onAccessibilityEscape={onClose} style={styles.card}>
        {/* Scrolls only when large text or a short phone leaves too little room. */}
        <ScrollView alwaysBounceVertical={false} contentContainerStyle={styles.body} style={styles.scroll}>
          {children}
        </ScrollView>
        <View style={styles.footer}>{footer}</View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  body: { paddingBottom: 6, paddingHorizontal: 20, paddingTop: 28 },
  card: {
    backgroundColor: color.ground,
    borderRadius: 36,
    flexShrink: 1,
    maxWidth: 420,
    overflow: 'hidden',
    width: '100%',
  },
  footer: { gap: 10, padding: 20 },
  screen: { alignItems: 'center', flex: 1, justifyContent: 'center', paddingHorizontal: 20 },
  scroll: { flexGrow: 0 },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(20,20,20,0.45)' },
})
