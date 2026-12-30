import { useRouter } from 'expo-router'
import { Platform, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { sampleOf } from '@/features/people/people'
import { color, font, screenTitle } from '@/ui/theme'
import { UiKite } from '@/ui/ui-kite'
import { UiUsdc } from '@/ui/ui-marks'
import { UiAvatar } from '@/ui/ui-photo'
import { UiScreen } from '@/ui/ui-screen'

import { WorldUiOption } from './ui/world-ui-option'
import { useWorld, type World } from './world-provider'

const FACES = ['lin', 'theo', 'maya']

type Props = { busy?: boolean; here: World | null; onChoose: (world: World) => void }

function Options({ busy, here, onChoose }: Props) {
  return (
    <View style={styles.options}>
      <WorldUiOption
        art={
          <View style={styles.faces}>
            {FACES.map((id, index) => {
              const person = sampleOf(id)
              return person ? (
                <View key={id} style={[styles.face, index > 0 && styles.over]}>
                  <UiAvatar focus={person.focus} size={50} source={person.photo} />
                </View>
              ) : null
            })}
          </View>
        }
        detail="Sample people and free test money. See a whole match in a few minutes."
        disabled={busy && here !== 'demo'}
        here={here === 'demo'}
        onPress={() => onChoose('demo')}
        title="Try the demo"
        tone="demo"
      />
      <WorldUiOption
        art={
          <View style={styles.coin}>
            <UiUsdc size={50} />
          </View>
        }
        detail="Others can see your card, and every match holds real USDC."
        disabled={busy && here !== 'real'}
        here={here === 'real'}
        onPress={() => onChoose('real')}
        title="Meet real people"
        tone="real"
      />
    </View>
  )
}

/** Asked once, after you sign in. */
export function WorldFeature() {
  const { choose } = useWorld()
  return (
    <UiScreen>
      <View style={styles.page}>
        <View style={styles.head}>
          <UiKite size={64} />
          <Text accessibilityRole="header" style={[screenTitle, styles.title]}>
            How do you want to start?
          </Text>
        </View>
        <Options here={null} onChoose={choose} />
        <Text style={styles.later}>You can switch any time, in You.</Text>
      </View>
    </UiScreen>
  )
}

/** The same choice later on, as a sheet over the page. */
export function WorldFeatureSwitch() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { busy, choose, world } = useWorld()
  return (
    <View style={[styles.sheet, { paddingBottom: Platform.OS === 'ios' ? 8 : insets.bottom + 20 }]}>
      <Text accessibilityRole="header" style={[screenTitle, styles.sheetTitle]}>
        {world === 'demo' ? 'You are in the demo' : 'You are meeting real people'}
      </Text>
      <Options
        busy={busy}
        here={world}
        // Another world starts its screens anew, which closes this sheet too.
        onChoose={(next) => (next === world ? router.back() : choose(next))}
      />
      <Text accessibilityLiveRegion="polite" style={styles.later}>
        {busy
          ? 'Something is still on its way. You can switch in a moment.'
          : 'Each side keeps its own chats and balance.'}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  coin: { backgroundColor: color.white, borderRadius: 28, padding: 3 },
  face: { borderColor: color.gold, borderRadius: 28, borderWidth: 3 },
  faces: { flexDirection: 'row' },
  head: { alignItems: 'center', gap: 14 },
  later: { color: color.muted, fontFamily: font.body, fontSize: 15, textAlign: 'center' },
  options: { gap: 12 },
  over: { marginLeft: -16 },
  page: { flex: 1, gap: 24, justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 16 },
  sheet: { gap: 18, paddingHorizontal: 20, paddingTop: 34 },
  sheetTitle: { fontSize: 26, textAlign: 'center' },
  title: { fontSize: 30, textAlign: 'center' },
})
