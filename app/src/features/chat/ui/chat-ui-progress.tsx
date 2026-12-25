import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'

import type { Person } from '@/features/people/people'
import { useMe } from '@/features/profile/data-access/profile-provider'
import { color } from '@/ui/theme'
import { UiKite } from '@/ui/ui-kite'
import { UiAvatar } from '@/ui/ui-photo'
import { UiTooltip } from '@/ui/ui-tooltip'

const FACE = 56
const KITE = 48
const SAG = 26
// Long enough to read both lines.
const STAY_MS = 5000

type Props = { blur: number; detail: string; person: Person; progress: number; title: string }

/**
 * The string between you two. The kite travels along it as you both reply. It says where you stand when the chat
 * opens, and again when tapped.
 */
export function ChatUiProgress({ blur, detail, person, progress, title }: Props) {
  const me = useMe()
  const [open, setOpen] = useState(true)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => setOpen(false), STAY_MS)
    return () => clearTimeout(timer)
  }, [open])

  const start = FACE + 8
  const span = width - start * 2
  const x = start + span * (0.12 + 0.76 * progress)
  const t = (x - start) / Math.max(span, 1)
  const y = FACE / 2 + 2 * t * (1 - t) * SAG
  return (
    <Pressable
      accessibilityLabel={`${title}. ${detail}`}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onPress={() => setOpen(!open)}
      style={styles.row}
    >
      <UiAvatar {...me.face} size={FACE} />
      <UiAvatar blur={blur} focus={person.focus} size={FACE} source={person.photo} />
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
          {open ? <UiTooltip detail={detail} room={width} title={title} x={x} y={y + KITE / 2 + 6} /> : null}
        </>
      ) : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  kite: { position: 'absolute' },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    marginHorizontal: 20,
    marginTop: 16,
    // The tooltip hangs over the messages.
    zIndex: 1,
  },
  string: { left: 0, position: 'absolute', top: 0 },
})
