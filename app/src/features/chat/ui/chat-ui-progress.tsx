import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'

import { you, type Person } from '@/features/people/people'
import { color } from '@/ui/theme'
import { UiKite } from '@/ui/ui-kite'
import { UiAvatar } from '@/ui/ui-photo'

const FACE = 56
const KITE = 48
const SAG = 26

/** The string between you two. The kite travels along it as you both reply. */
export function ChatUiProgress({ person, progress }: { person: Person; progress: number }) {
  const [width, setWidth] = useState(0)
  const start = FACE + 8
  const span = width - start * 2
  const x = start + span * (0.12 + 0.76 * progress)
  const t = (x - start) / Math.max(span, 1)
  const y = FACE / 2 + 2 * t * (1 - t) * SAG
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.row}>
      <UiAvatar focus={you.focus} size={FACE} source={you.photo} />
      <UiAvatar focus={person.focus} size={FACE} source={person.photo} />
      {width ? (
        <>
          <Svg height={FACE} pointerEvents="none" style={styles.string} width={width}>
            <Path
              d={`M${start} ${FACE / 2}Q${width / 2} ${FACE / 2 + SAG} ${width - start} ${FACE / 2}`}
              fill="none"
              stroke={color.panelShade}
              strokeDasharray="0.1 9"
              strokeLinecap="round"
              strokeWidth={4}
            />
          </Svg>
          <View style={[styles.kite, { left: x - KITE / 2, top: y - KITE / 2 }]}>
            <UiKite size={KITE} />
          </View>
        </>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  kite: { position: 'absolute' },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8, marginHorizontal: 20, marginTop: 16 },
  string: { left: 0, position: 'absolute', top: 0 },
})
