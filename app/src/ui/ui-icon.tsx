import Svg, { Path } from 'react-native-svg'

const line = {
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  close: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  down: 'M12 5v14M6 13l6 6 6-6',
  out: 'M7 17L17 7M8 7h9v9',
  up: 'M12 19V5M6 11l6-6 6 6',
}

const solid = {
  dots: 'M5 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm7 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm7 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
  heart: 'M12 20.5S3 15 3 8.8A4.8 4.8 0 0 1 12 6.6a4.8 4.8 0 0 1 9 2.2C21 15 12 20.5 12 20.5z',
  pin: 'M12 2.5a7 7 0 0 0-7 7c0 5 7 12 7 12s7-7 7-12a7 7 0 0 0-7-7zm0 9.5a2.6 2.6 0 1 1 0-5.2 2.6 2.6 0 0 1 0 5.2z',
}

export type IconName = keyof typeof line | keyof typeof solid

export function UiIcon({ color, name, size = 24 }: { color: string; name: IconName; size?: number }) {
  return (
    <Svg height={size} viewBox="0 0 24 24" width={size}>
      {name in line ? (
        <Path
          d={line[name as keyof typeof line]}
          fill="none"
          stroke={color}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2.4}
        />
      ) : (
        <Path d={solid[name as keyof typeof solid]} fill={color} fillRule="evenodd" />
      )}
    </Svg>
  )
}
