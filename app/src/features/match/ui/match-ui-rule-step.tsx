import { StyleSheet, Text, View } from 'react-native'

import type { RuleStep } from '../util/rule-steps'

export function MatchUiRuleStep({ index, step }: { index: number; step: RuleStep }) {
  return (
    <View style={styles.row}>
      <View style={styles.badge}>
        <Text style={styles.number}>{index}</Text>
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>{step.title}</Text>
        <Text style={styles.detail}>{step.detail}</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    height: 30,
    justifyContent: 'center',
    width: 30,
  },
  detail: { color: '#6B6E78', fontSize: 15 },
  number: { color: '#0C0F14', fontSize: 15, fontWeight: '700' },
  row: { alignItems: 'center', flexDirection: 'row', gap: 14, paddingVertical: 12 },
  text: { flex: 1 },
  title: { color: '#0C0F14', fontSize: 15, fontWeight: '700' },
})
