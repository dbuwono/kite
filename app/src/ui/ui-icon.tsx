import Svg, { Path } from 'react-native-svg'

const line = {
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  up: 'M12 19V5M6 11l6-6 6 6',
}

const solid = {
  chat: 'M9.5 3.5C5.4 3.5 2.5 6 2.5 9.2c0 1.7.8 3.2 2.1 4.2l-.5 3 3-1.6c.7.2 1.6.3 2.4.3 4.1 0 7-2.6 7-5.9S13.6 3.5 9.5 3.5zM18.3 9.7c0 4.1-3.5 7-7.8 7.3 1.2 1.7 3.2 2.7 5.5 2.7.6 0 1.2-.1 1.8-.2l2.7 1.5-.4-2.7c1.2-.9 1.9-2.2 1.9-3.7 0-2-1.4-3.9-3.7-4.9z',
  heart: 'M12 20.5S3 15 3 8.8A4.8 4.8 0 0 1 12 6.6a4.8 4.8 0 0 1 9 2.2C21 15 12 20.5 12 20.5z',
  home: 'M4 10.2L10.7 4.6a2 2 0 0 1 2.6 0L20 10.2V18a2.6 2.6 0 0 1-2.6 2.6H6.6A2.6 2.6 0 0 1 4 18z',
  pin: 'M12 2.5a7 7 0 0 0-7 7c0 5 7 12 7 12s7-7 7-12a7 7 0 0 0-7-7zm0 9.5a2.6 2.6 0 1 1 0-5.2 2.6 2.6 0 0 1 0 5.2z',
  user: 'M12 12.2a4.4 4.4 0 1 0 0-8.8 4.4 4.4 0 0 0 0 8.8zM4 20.2c.6-3.9 3.8-6.4 8-6.4s7.4 2.5 8 6.4c.1.5-.3.9-.8.9H4.8c-.5 0-.9-.4-.8-.9z',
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
