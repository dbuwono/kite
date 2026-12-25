import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'

import { hoursLeft, type Chat } from '@/features/match/util/match-book'
import { personOf, you } from '@/features/people/people'
import { color, font } from '@/ui/theme'
import { UiPhotoKite } from '@/ui/ui-kite'
import { UiAvatar } from '@/ui/ui-photo'

const HEIGHT = 282
const WIDTH = 116
const TALL = WIDTH * 1.36
const HAND = 60

// Where each kite flies: its centre as a share of the width, its top, and its tilt in degrees.
const SPOTS = [
  { x: 0.27, top: 38, tilt: -6 },
  { x: 0.73, top: 6, tilt: 8 },
]

/** The stakes in the air: one kite per open chat, all on strings held by you. The first two are drawn. */
export function WalletUiHeldKites({ chats, now }: { chats: Chat[]; now: number }) {
  const router = useRouter()
  const [width, setWidth] = useState(0)
  const flying = chats.slice(0, SPOTS.length).flatMap((chat, i) => {
    const person = personOf(chat.personId)
    if (!person) return []
    const spot = SPOTS[i]
    const cx = width * spot.x
    const cy = spot.top + TALL / 2
    const angle = (spot.tilt * Math.PI) / 180
    const tail = { x: cx - (Math.sin(angle) * TALL) / 2, y: cy + (Math.cos(angle) * TALL) / 2 }
    return [{ chat, cx, person, spot, tail }]
  })

  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.sky}>
      {width ? (
        <Svg height={HEIGHT} pointerEvents="none" style={styles.strings} width={width}>
          {flying.map(({ person, tail }) => (
            <Path
              d={`M${tail.x} ${tail.y - 4}C${tail.x} ${tail.y + 50} ${width / 2} ${HEIGHT - 80} ${width / 2} ${HEIGHT - 20}`}
              fill="none"
              key={person.id}
              stroke={color.ink}
              strokeWidth={2}
            />
          ))}
        </Svg>
      ) : null}
      {width
        ? flying.map(({ chat, cx, person, spot }, i) => (
            <Pressable
              accessibilityLabel={`${person.name}, ${hoursLeft(chat.match, now)} hours left`}
              accessibilityRole="button"
              key={person.id}
              onPress={() => router.push({ pathname: '/chat/[id]', params: { id: person.id } })}
              style={[styles.kite, { left: cx - WIDTH / 2, top: spot.top }]}
            >
              <View style={{ transform: [{ rotate: `${spot.tilt}deg` }] }}>
                <UiPhotoKite focus={person.focus} source={person.photo} width={WIDTH} />
              </View>
              <View style={[styles.tag, i ? styles.tagRight : styles.tagLeft]}>
                <Text style={styles.name}>{person.name}</Text>
                <Text style={styles.time}>{hoursLeft(chat.match, now)}h left</Text>
              </View>
            </Pressable>
          ))
        : null}
      <View style={styles.hand}>
        <UiAvatar focus={you.focus} size={HAND} source={you.photo} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  hand: {
    alignSelf: 'center',
    borderColor: color.white,
    borderRadius: HAND / 2 + 4,
    borderWidth: 4,
    bottom: -34,
    position: 'absolute',
    zIndex: 1,
  },
  kite: { position: 'absolute', width: WIDTH },
  name: { color: color.ink, fontFamily: font.bold, fontSize: 17 },
  sky: { height: HEIGHT, zIndex: 1 },
  strings: { left: 0, position: 'absolute', top: 0 },
  tag: { position: 'absolute', top: TALL + 4 },
  tagLeft: { left: -6 },
  tagRight: { right: -10 },
  time: { color: color.muted, fontFamily: font.body, fontSize: 15 },
})
