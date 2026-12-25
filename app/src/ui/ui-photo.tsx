import { Image } from 'expo-image'
import { StyleSheet, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native'

import { color } from './theme'

// At its strongest you can tell that there is a person, and not who.
const BLUR = 45

type Focus = { x: number; y: number }

/** A round crop centred on the face. */
export function UiAvatar({
  blur = 0,
  dim,
  focus,
  size,
  source,
  zoom = 2,
}: {
  /** 0 is sharp, 1 hides who it is. */
  blur?: number
  dim?: boolean
  focus: Focus
  size: number
  source: ImageSourcePropType
  zoom?: number
}) {
  const width = size * zoom
  const height = (width * 4) / 3
  return (
    <View style={{ borderRadius: size / 2, height: size, opacity: dim ? 0.5 : 1, overflow: 'hidden', width: size }}>
      <Image
        blurRadius={blur * BLUR}
        source={source as number}
        style={{
          height,
          left: size / 2 - width * focus.x,
          position: 'absolute',
          top: size / 2 - height * focus.y,
          width,
        }}
      />
    </View>
  )
}

/** Fills its box. The photo is drawn a little larger so the film border at its edge never shows. */
export function UiPhoto({
  alt,
  blur = 0,
  dim,
  focus,
  source,
  style,
}: {
  alt: string
  blur?: number
  dim?: boolean
  focus: Focus
  source: ImageSourcePropType
  style?: StyleProp<ViewStyle>
}) {
  return (
    <View style={[styles.box, style]}>
      <Image
        accessibilityLabel={alt}
        blurRadius={blur * BLUR}
        contentFit="cover"
        contentPosition={{ left: `${focus.x * 100}%`, top: `${focus.y * 100}%` }}
        source={source as number}
        style={[styles.photo, dim && styles.dim]}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { backgroundColor: color.ground, overflow: 'hidden' },
  dim: { opacity: 0.4 },
  photo: { height: '108%', left: '-4%', position: 'absolute', top: '-4%', width: '108%' },
})
