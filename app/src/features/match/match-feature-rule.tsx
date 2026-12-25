import type { Rule } from '@kite/sdk'
import { StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { MatchUiRuleStep } from './ui/match-ui-rule-step'
import { ruleSteps } from './util/rule-steps'

// Until the app reads /config from the backend, the rule shown is the one the contract tests use.
const RULE: Rule = { stake: 20_000_000n, window: 48 * 3600, goal: 10 }

export function MatchFeatureRule() {
  return (
    <SafeAreaView style={styles.screen}>
      <Text style={styles.brand}>Kite</Text>
      <Text style={styles.heading}>Someone is always on the other end.</Text>
      <View style={styles.card}>
        {ruleSteps(RULE).map((step, i) => (
          <MatchUiRuleStep index={i + 1} key={step.title} step={step} />
        ))}
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  brand: { color: '#B83242', fontSize: 22, fontWeight: '800' },
  card: { backgroundColor: '#EFEFF4', borderRadius: 24, marginTop: 24, paddingHorizontal: 18, paddingVertical: 2 },
  heading: { color: '#0C0F14', fontSize: 28, fontWeight: '800', letterSpacing: -0.6, marginTop: 16 },
  screen: { backgroundColor: '#FFFFFF', flex: 1, padding: 24 },
})
