import { StyleSheet, Switch, Text, View } from 'react-native'

import { color, font } from '@/ui/theme'

type Props = { on: boolean; onChange: (on: boolean) => void }

/** Meet people by what they write first. */
export function WalletUiBlind({ on, onChange }: Props) {
  return (
    <View style={styles.box}>
      <View style={styles.text}>
        <Text style={styles.title}>Blind mode</Text>
        <Text style={styles.detail}>Photos start blurred and clear a little with every reply.</Text>
      </View>
      <Switch
        accessibilityLabel="Blind mode"
        onValueChange={onChange}
        style={styles.toggle}
        thumbColor={color.white}
        trackColor={{ false: color.panelShade, true: color.red }}
        value={on}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    backgroundColor: color.panel,
    borderRadius: 28,
    flexDirection: 'row',
    gap: 16,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  detail: { color: color.muted, fontFamily: font.body, fontSize: 16, lineHeight: 21 },
  text: { flex: 1, gap: 2 },
  // A switch sits at the top of its row unless told otherwise.
  toggle: { alignSelf: 'center' },
  title: { color: color.ink, fontFamily: font.bold, fontSize: 18, lineHeight: 24 },
})
