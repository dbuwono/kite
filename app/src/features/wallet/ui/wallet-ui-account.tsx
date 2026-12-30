import { Pressable, StyleSheet, Text, View } from 'react-native'

import { color, font } from '@/ui/theme'
import { UiGlass } from '@/ui/ui-glass'
import { UiIcon } from '@/ui/ui-icon'

type Props = {
  deleting: boolean
  onDelete: () => void
  onPrivacy: () => void
  onSignOut: () => void
  /** Left out when there is only one world to be in. */
  onSwitch?: () => void
  switchTitle: string
}

/** What you do with the account itself, in one glass card at the end of the page. */
export function WalletUiAccount({ deleting, onDelete, onPrivacy, onSignOut, onSwitch, switchTitle }: Props) {
  return (
    <UiGlass style={styles.card}>
      {onSwitch ? <Row disabled={deleting} onPress={onSwitch} title={switchTitle} /> : null}
      <Row hint="Opens the website" onPress={onPrivacy} opens title="Privacy policy" />
      <Row disabled={deleting} onPress={onSignOut} title="Sign out" />
      <Row disabled={deleting} last onPress={onDelete} title={deleting ? 'Deleting…' : 'Delete account'} warns />
    </UiGlass>
  )
}

type RowProps = {
  disabled?: boolean
  hint?: string
  last?: boolean
  onPress: () => void
  /** Leads out of the app. */
  opens?: boolean
  title: string
  warns?: boolean
}

function Row({ disabled, hint, last, onPress, opens, title, warns }: RowProps) {
  return (
    <Pressable
      accessibilityHint={hint}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, !last && styles.divider, (pressed || disabled) && styles.dim]}
    >
      <Text style={[styles.title, warns && styles.warns]}>{title}</Text>
      {opens ? (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <UiIcon color={color.muted} name="out" size={18} />
        </View>
      ) : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: 28, marginTop: 8, paddingHorizontal: 20, paddingVertical: 4 },
  dim: { opacity: 0.5 },
  divider: { borderBottomColor: color.panelPressed, borderBottomWidth: 1 },
  row: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', minHeight: 56 },
  title: { color: color.ink, fontFamily: font.bold, fontSize: 17 },
  warns: { color: color.redShade },
})
