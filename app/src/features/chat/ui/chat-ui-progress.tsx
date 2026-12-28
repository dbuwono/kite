import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'

import type { Person } from '@/features/people/people'
import { useMe } from '@/features/profile/data-access/profile-provider'
import { color, font } from '@/ui/theme'
import { UiKite } from '@/ui/ui-kite'
import { UiAvatar } from '@/ui/ui-photo'
import { UiTooltip } from '@/ui/ui-tooltip'

const FACE = 56
const KITE = 48
const SAG = 26
// Long enough to read both lines.
const STAY_MS = 5000

type Props = {
  blur: number
  person: Person
  progress: number
  /** Whose turn it is and how long is left. Always on screen: it is the one rule of the app. */
  status: string
  /** How far there is to go, shown when the chat opens and again on tap. Left out once the chat is closed. */
  tip?: { detail: string; title: string }
  urgent?: boolean
}

// The tooltip opens below the status line, which must stay readable.
const STATUS = 40

export function ChatUiProgress({ blur, person, progress, status, tip, urgent }: Props) {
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
    <View style={styles.box}>
      <Pressable
        accessibilityHint={tip ? 'Shows how many replies are left' : undefined}
        accessibilityLabel={tip ? `${status}. ${tip.title}. ${tip.detail}` : status}
        accessibilityRole={tip ? 'button' : undefined}
        disabled={!tip}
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
            {open && tip ? (
              <UiTooltip detail={tip.detail} room={width} title={tip.title} x={x} y={y + KITE / 2 + STATUS} />
            ) : null}
          </>
        ) : null}
      </Pressable>
      <Text accessible={false} maxFontSizeMultiplier={1.3} style={[styles.status, urgent && styles.urgent]}>
        {status}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  kite: { position: 'absolute' },
  // The tooltip hangs over the messages.
  box: { marginBottom: 8, marginHorizontal: 20, marginTop: 16, zIndex: 1 },
  row: { flexDirection: 'row', justifyContent: 'space-between', zIndex: 1 },
  status: { color: color.muted, fontFamily: font.bold, fontSize: 15, marginTop: 10, textAlign: 'center' },
  urgent: { color: color.redShade },
  string: { left: 0, position: 'absolute', top: 0 },
})
