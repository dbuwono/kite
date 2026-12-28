import { View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { toQR } from 'toqr'

import { color } from './theme'

const QUIET = 2

export function UiQr({ label, size, value }: { label: string; size: number; value: string }) {
  const cells = toQR(value)
  const side = Math.sqrt(cells.length)
  let d = ''
  cells.forEach((on, i) => {
    if (on) d += `M${(i % side) + QUIET} ${Math.floor(i / side) + QUIET}h1v1h-1z`
  })
  const box = side + QUIET * 2
  return (
    <View accessibilityLabel={label} accessibilityRole="image" accessible>
      <Svg height={size} viewBox={`0 0 ${box} ${box}`} width={size}>
        <Path d={`M0 0h${box}v${box}h-${box}z`} fill={color.white} />
        <Path d={d} fill={color.ink} />
      </Svg>
    </View>
  )
}
