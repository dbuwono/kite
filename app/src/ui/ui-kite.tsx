import { useId } from 'react'
import type { ImageSourcePropType } from 'react-native'
import Svg, { Circle, ClipPath, Defs, Image as SvgImage, Path, Polygon } from 'react-native-svg'

import { color } from './theme'

/** Lilt, the Kite mascot. */
export function UiKite({ size, tail = true }: { size: number; tail?: boolean }) {
  return (
    <Svg height={size} viewBox={tail ? '0 0 100 100' : '19 2 76 76'} width={size}>
      {tail ? (
        <Path
          d="M38 72C30 78 34 86 26 89C18 92 16 97 8 96"
          fill="none"
          stroke={color.red}
          strokeLinecap="round"
          strokeWidth={4}
        />
      ) : null}
      <Path
        d="M34 12L82 8C87 8 90 12 89 17L80 62C79 66 76 68 72 68L38 73C34 73 31 71 30 67L25 22C25 16 28 12 34 12Z"
        fill={color.red}
      />
      <Circle cx={47} cy={38} fill={color.white} r={4} />
      <Circle cx={68} cy={35} fill={color.white} r={4} />
      <Path d="M50 49Q59 57 67 47" fill="none" stroke={color.white} strokeLinecap="round" strokeWidth={4} />
    </Svg>
  )
}

export function UiMiniKite({ tint }: { tint: string }) {
  return (
    <Svg height={40} style={{ flexShrink: 1 }} viewBox="0 0 19 40" width={19}>
      <Path d="M9.5 1L18 9.5L9.5 24L1 9.5Z" fill={tint} />
      <Path d="M9.5 24C9.5 30 14 29 12 34C11 37 7 36 6 39" fill="none" stroke={tint} strokeWidth={1.8} />
    </Svg>
  )
}

/** A photo cut to the shape of a kite, with a red frame. `focus` is the face, as a share of the photo. */
export function UiPhotoKite({
  focus,
  source,
  width,
}: {
  focus: { x: number; y: number }
  source: ImageSourcePropType
  width: number
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const photoWidth = 190
  const photoHeight = (photoWidth * 4) / 3
  return (
    <Svg height={width * 1.36} viewBox="0 0 100 136" width={width}>
      <Defs>
        <ClipPath id={id}>
          <Polygon points="50,8 93,49 50,126 7,49" />
        </ClipPath>
      </Defs>
      <Polygon fill={color.red} points="50,0 100,49 50,136 0,49" />
      <SvgImage
        clipPath={`url(#${id})`}
        height={photoHeight}
        href={source}
        preserveAspectRatio="xMidYMid slice"
        width={photoWidth}
        x={50 - photoWidth * focus.x}
        y={56 - photoHeight * focus.y}
      />
    </Svg>
  )
}
