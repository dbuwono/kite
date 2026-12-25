import Svg, { Circle, Path } from 'react-native-svg'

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

export function UiMiniKite({ height = 40, tint }: { height?: number; tint: string }) {
  return (
    <Svg height={height} style={{ flexShrink: 1 }} viewBox="0 0 19 40" width={(height * 19) / 40}>
      <Path d="M9.5 1L18 9.5L9.5 24L1 9.5Z" fill={tint} />
      <Path d="M9.5 24C9.5 30 14 29 12 34C11 37 7 36 6 39" fill="none" stroke={tint} strokeWidth={1.8} />
    </Svg>
  )
}
