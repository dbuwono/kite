import { useLoginWithEmail, useLoginWithOAuth } from '@privy-io/expo'
import { useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, StyleSheet, Text, TextInput, View } from 'react-native'

import { color, font, screenTitle } from '@/ui/theme'
import { UiButton } from '@/ui/ui-button'
import { UiKite } from '@/ui/ui-kite'
import { UiQuietButton } from '@/ui/ui-quiet-button'
import { UiScreen } from '@/ui/ui-screen'

import { useAccount } from './account-provider'

const words = (e: unknown) => (e instanceof Error ? e.message : String(e))

export function AccountFeatureLogin() {
  const { logout, problem, retry, signedIn } = useAccount()
  const { loginWithCode, sendCode } = useLoginWithEmail()
  const google = useLoginWithOAuth()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = (job: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    job()
      .catch((e) => setError(words(e)))
      .finally(() => setBusy(false))
  }

  if (signedIn)
    return (
      <UiScreen
        footer={
          problem ? (
            <View style={styles.actions}>
              <UiButton label="Try again" onPress={retry} title="Try again" />
              <UiQuietButton onPress={logout} title="Use another account" />
            </View>
          ) : null
        }
      >
        <View style={styles.body}>
          <UiKite size={72} />
          <Text style={[screenTitle, styles.title]}>
            {problem ? 'We could not set up your account' : 'Setting up your account'}
          </Text>
          <Text style={styles.line}>{problem ?? 'This takes a few seconds the first time.'}</Text>
          {problem ? null : <ActivityIndicator color={color.red} />}
        </View>
      </UiScreen>
    )

  const send = () => {
    if (!busy && email.includes('@')) run(async () => setSent((await sendCode({ email })).success))
  }
  const enter = () => {
    if (!busy && code.length === 6) run(() => loginWithCode({ code, email }))
  }
  const restart = () => {
    setSent(false)
    setCode('')
    setError(null)
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.page}>
      <UiScreen
        footer={
          <View style={styles.actions}>
            {sent ? (
              <UiButton
                disabled={busy || code.length < 6}
                label="Sign in"
                onPress={enter}
                title={busy ? 'Signing in…' : 'Sign in'}
              />
            ) : (
              <UiButton
                disabled={busy || !email.includes('@')}
                label="Email me a code"
                onPress={send}
                title={busy ? 'One moment…' : 'Email me a code'}
              />
            )}
            {sent ? (
              <UiQuietButton disabled={busy} onPress={restart} title="Use a different email" />
            ) : (
              <UiQuietButton
                disabled={busy}
                onPress={() => run(() => google.login({ provider: 'google' }))}
                title="Continue with Google"
              />
            )}
          </View>
        }
      >
        <View style={styles.body}>
          <UiKite size={72} />
          <Text style={[screenTitle, styles.title]}>Kite</Text>
          <Text style={styles.line}>
            {sent ? `We sent a 6-digit code to ${email}.` : 'Sign in to meet people who reply.'}
          </Text>
          <TextInput
            accessibilityLabel="Your email"
            autoCapitalize="none"
            autoComplete="email"
            cursorColor={color.red}
            editable={!sent && !busy}
            keyboardType="email-address"
            onChangeText={(text) => setEmail(text.trim())}
            onSubmitEditing={send}
            placeholder="you@example.com"
            placeholderTextColor={color.hint}
            returnKeyType="go"
            selectionColor={color.red}
            style={styles.field}
            value={email}
          />
          {sent ? (
            <TextInput
              accessibilityLabel="The code from your email"
              autoComplete="one-time-code"
              autoFocus
              cursorColor={color.red}
              keyboardType="number-pad"
              maxLength={6}
              onChangeText={setCode}
              onSubmitEditing={enter}
              placeholder="6-digit code"
              placeholderTextColor={color.hint}
              selectionColor={color.red}
              style={styles.field}
              value={code}
            />
          ) : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      </UiScreen>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  actions: { gap: 10 },
  body: { alignItems: 'center', flex: 1, gap: 14, justifyContent: 'center', paddingHorizontal: 28 },
  error: { color: color.redShade, fontFamily: font.body, fontSize: 15, textAlign: 'center' },
  field: {
    alignSelf: 'stretch',
    backgroundColor: color.panel,
    borderRadius: 18,
    color: color.ink,
    fontFamily: font.body,
    fontSize: 18,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  line: { color: color.muted, fontFamily: font.body, fontSize: 17, textAlign: 'center' },
  page: { backgroundColor: color.ground, flex: 1 },
  title: { marginTop: 4 },
})
