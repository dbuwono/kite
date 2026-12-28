import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { color } from './theme'

/** Keeps the clock readable while a page scrolls under it. */
export function UiStatusCover() {
  const { top } = useSafeAreaInsets()
  return (
    <View
      pointerEvents="none"
      style={{ backgroundColor: color.ground, height: top, left: 0, position: 'absolute', right: 0, top: 0 }}
    />
  )
}
