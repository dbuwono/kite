import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { color } from './theme'

/** A page with a scrolling body, so nothing is cut off on short phones, and a footer that stays in reach. */
export function UiScreen({
  children,
  footer,
  header,
}: {
  children: ReactNode
  footer?: ReactNode
  header?: ReactNode
}) {
  const insets = useSafeAreaInsets()
  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom + 12, paddingTop: insets.top + 8 }]}>
      {header ? <View style={styles.header}>{header}</View> : null}
      <ScrollView alwaysBounceVertical={false} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  body: { flexGrow: 1 },
  footer: { paddingHorizontal: 24, paddingTop: 12 },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20 },
  screen: { backgroundColor: color.ground, flex: 1 },
})
