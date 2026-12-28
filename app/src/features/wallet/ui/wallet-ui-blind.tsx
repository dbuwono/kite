import { StyleSheet, Switch, Text, View } from 'react-native'

import { useMe } from '@/features/profile/data-access/profile-provider'
import { color, font } from '@/ui/theme'
import { UiAvatar } from '@/ui/ui-photo'

type Props = { on: boolean; onChange: (on: boolean) => void }

export function WalletUiBlind({ on, onChange }: Props) {
  const me = useMe()
  return (
    <View style={styles.box}>
      {/* Your own photo, the way others see it at the start of a blind chat. */}
      <UiAvatar {...me.face} blur={on ? 1 : 0.35} size={52} />
      <View style={styles.text}>
        <Text style={styles.title}>Blind date mode</Text>
        <Text style={styles.detail}>Photos clear up as you both reply.</Text>
      </View>
      <Switch
        accessibilityLabel="Blind date mode"
        ios_backgroundColor="rgba(255,255,255,0.32)"
        onValueChange={onChange}
        style={styles.toggle}
        thumbColor={color.white}
        trackColor={{ false: 'rgba(255,255,255,0.32)', true: color.red }}
        value={on}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    backgroundColor: color.ink,
    borderRadius: 28,
    flexDirection: 'row',
    gap: 14,
    paddingHorizontal: 18,
    paddingVertical: 18,
  },
  detail: { color: 'rgba(255,255,255,0.72)', fontFamily: font.body, fontSize: 15, lineHeight: 20 },
  text: { flex: 1, gap: 2 },
  // A switch sits at the top of its row unless told otherwise.
  toggle: { alignSelf: 'center' },
  title: { color: color.white, fontFamily: font.heavy, fontSize: 19, letterSpacing: -0.3, lineHeight: 24 },
})
