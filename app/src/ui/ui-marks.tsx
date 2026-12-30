import Svg, { Circle, G, Path } from 'react-native-svg'

import { color } from './theme'

/** The mark of the dollar coin Kite holds. */
export function UiUsdc({ size = 20 }: { size?: number }) {
  return (
    <Svg accessibilityLabel="USDC" height={size} viewBox="0 0 34 34" width={size}>
      <Circle cx={17} cy={17} fill="#2775CA" r={17} />
      <G fill="none" stroke={color.white} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M13 6.8a11 11 0 0 0 0 20.4M21 6.8a11 11 0 0 1 0 20.4" strokeWidth={2.2} />
        <Path
          d="M20.4 14.2c0-1.600-1.400-2.600-3.400-2.600s-3.300 1-3.300 2.500c0 3.700 6.800 1.900 6.800 5.600 0 1.600-1.500 2.700-3.500 2.700s-3.500-1.100-3.500-2.700M17 9.400v2.200M17 22.400v2.200"
          strokeWidth={2}
        />
      </G>
    </Svg>
  )
}

/** The mark of the network every stake moves on. */
export function UiStellar({ size = 18, tint = color.ink }: { size?: number; tint?: string }) {
  return (
    <Svg accessibilityLabel="Stellar" height={size} viewBox="0 0 24 24" width={size}>
      <Path
        d="M12.283 1.851A10.154 10.154 0 001.846 12.002c0 .259.01.516.03.773A1.847 1.847 0 01.872 14.56L0 15.005v2.074l2.568-1.309.832-.424.82-.417 14.71-7.496 1.653-.842L24 4.85V2.776l-3.387 1.728-2.89 1.473-13.955 7.108a8.376 8.376 0 01-.07-1.086 8.313 8.313 0 0112.366-7.247l1.654-.843.247-.126a10.154 10.154 0 00-5.682-1.932zM24 6.925L5.055 16.571l-1.653.844L0 19.15v2.072L3.378 19.500l2.890-1.473 13.970-7.117a8.474 8.474 0 01.070 1.092A8.313 8.313 0 017.930 19.248l-.101.054-1.793.914a10.154 10.154 0 0016.119-8.214c0-.260-.010-.522-.030-.780a1.848 1.848 0 011.003-1.785L24 8.992Z"
        fill={tint}
      />
    </Svg>
  )
}

/** Google's own mark, in the colours its sign-in rules ask for. */
export function UiGoogle({ size = 18 }: { size?: number }) {
  return (
    <Svg height={size} viewBox="0 0 48 48" width={size}>
      <Path
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        fill="#EA4335"
      />
      <Path
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        fill="#4285F4"
      />
      <Path
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        fill="#FBBC05"
      />
      <Path
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        fill="#34A853"
      />
    </Svg>
  )
}
