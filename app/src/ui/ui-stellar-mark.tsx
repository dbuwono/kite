import Svg, { Path } from 'react-native-svg'

/** The Stellar mark: a ring cut by two rising lines. */
export function UiStellarMark({ color, size }: { color: string; size: number }) {
  return (
    <Svg height={size} viewBox="0 0 24 24" width={size}>
      <Path
        d="M19.2 6.9A8.8 8.8 0 0 0 3.7 14.8M4.8 17.1A8.8 8.8 0 0 0 20.3 9.2M1.4 16L22.6 5.2M1.4 18.8L22.6 8"
        fill="none"
        stroke={color}
        strokeWidth={1.9}
      />
    </Svg>
  )
}
