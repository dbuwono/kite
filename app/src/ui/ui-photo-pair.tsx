import type { ImageSourcePropType } from 'react-native'
import { StyleSheet, View } from 'react-native'

import { color } from './theme'
import { UiKite } from './ui-kite'
import { UiPhoto } from './ui-photo'

type Photo = { alt: string; blur?: number; focus: { x: number; y: number }; source: ImageSourcePropType; dim?: boolean }

/** Two tilted portraits joined by the kite. */
export function UiPhotoPair({ left, right }: { left: Photo; right: Photo }) {
  return (
    <View style={styles.pair}>
      <UiPhoto
        alt={left.alt}
        blur={left.blur}
        focus={left.focus}
        source={left.source}
        style={[styles.photo, styles.left]}
      />
      <UiPhoto
        alt={right.alt}
        blur={right.blur}
        dim={right.dim}
        focus={right.focus}
        source={right.source}
        style={[styles.photo, styles.right]}
      />
      <View style={styles.kite}>
        <UiKite size={42} tail={false} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  kite: {
    alignItems: 'center',
    backgroundColor: color.white,
    borderRadius: 38,
    height: 76,
    justifyContent: 'center',
    left: 132,
    position: 'absolute',
    top: 146,
    width: 76,
  },
  left: { left: 0, top: 8, transform: [{ rotate: '-8deg' }] },
  pair: { alignSelf: 'center', height: 340, marginTop: 16, width: 340 },
  photo: { borderRadius: 34, height: 250, position: 'absolute', width: 184 },
  right: { right: 0, top: 74, transform: [{ rotate: '7deg' }] },
})
