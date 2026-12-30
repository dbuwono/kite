import {
  AppleAuthenticationButton,
  AppleAuthenticationButtonStyle,
  AppleAuthenticationButtonType,
} from 'expo-apple-authentication'
import { useLoginWithEmail, useLoginWithOAuth } from '@privy-io/expo'
import { useRef, useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native'

import { color, font, screenTitle } from '@/ui/theme'
import { UiButton } from '@/ui/ui-button'
import { UiKite } from '@/ui/ui-kite'
import { UiGoogle } from '@/ui/ui-marks'
import { UiQuietButton } from '@/ui/ui-quiet-button'
import { UiScreen } from '@/ui/ui-screen'

import { WorldFeature } from '@/features/world/world-feature'
import { useWorld } from '@/features/world/world-provider'

import { useAccount } from './account-provider'

const words = (e: unknown) => (e instanceof Error ? e.message : String(e))

export function AccountFeatureLogin() {
  const { logout, problem, retry, signedIn } = useAccount()
  const { canChoose, choose, world } = useWorld()
  const { loginWithCode, sendCode } = useLoginWithEmail()
  const { login } = useLoginWithOAuth()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Return and the button can both arrive before the screen has redrawn.
  const running = useRef(false)
  const run = (job: () => Promise<unknown>) => {
    if (running.current) return
    running.current = true
    setBusy(true)
    setError(null)
    job()
      .catch((e) => setError(words(e)))
      .finally(() => {
        running.current = false
        setBusy(false)
      })
  }

  const social = (provider: 'apple' | 'google') =>
    run(() =>
      login({ provider }).catch((e) => {
        // Closing the sheet is a choice, not an error.
        if (e?.code === 'login_with_oauth_was_cancelled_by_user') return
        throw new Error(`We could not sign you in with ${provider === 'apple' ? 'Apple' : 'Google'}. Please try again.`)
      }),
    )

  const restart = () => {
    setSent(false)
    setCode('')
    setError(null)
  }

  // Before the account is set up, so someone here for the demo never gets one on the real network.
  if (signedIn && !world) return <WorldFeature />
  if (signedIn)
    return (
      <UiScreen
        footer={
          problem ? (
            <View style={styles.actions}>
              <UiButton label="Try again" onPress={retry} title="Try again" />
              {canChoose ? (
                // Without it a world that does not work would lock you out of the one that holds your stake.
                <UiQuietButton
                  onPress={() => choose(world === 'demo' ? 'real' : 'demo')}
                  title={world === 'demo' ? 'Meet real people' : 'Try the demo'}
                />
              ) : null}
              <UiQuietButton
                onPress={() => {
                  restart()
                  void logout()
                }}
                title="Use another account"
              />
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
    if (email.includes('@')) run(async () => setSent((await sendCode({ email })).success))
  }
  const enter = () => {
    if (code.length === 6) run(() => loginWithCode({ code, email }))
  }
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.page}>
      <UiScreen
        footer={
          <View style={styles.actions}>
            {sent ? (
              <UiButton
                disabled={busy || code.length < 6}
                label={busy ? 'Signing in' : 'Sign in'}
                onPress={enter}
                title={busy ? 'Signing in…' : 'Sign in'}
              />
            ) : (
              <UiButton
                disabled={busy || !email.includes('@')}
                label={busy ? 'One moment' : 'Email me a code'}
                onPress={send}
                title={busy ? 'One moment…' : 'Email me a code'}
              />
            )}
            {sent ? (
              <UiQuietButton disabled={busy} onPress={restart} title="Use a different email" />
            ) : (
              <>
                {/* Apple wants its own button, at least as easy to see as the others. */}
                {Platform.OS === 'ios' ? (
                  <AppleAuthenticationButton
                    buttonStyle={AppleAuthenticationButtonStyle.BLACK}
                    buttonType={AppleAuthenticationButtonType.CONTINUE}
                    cornerRadius={24}
                    accessibilityState={{ disabled: busy }}
                    onPress={() => social('apple')}
                    style={[styles.apple, busy && styles.off]}
                  />
                ) : null}
                <UiQuietButton
                  disabled={busy}
                  icon={<UiGoogle />}
                  onPress={() => social('google')}
                  title="Continue with Google"
                />
              </>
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
              onChangeText={(text) => setCode(text.replace(/\D/g, '').slice(0, 6))}
              onSubmitEditing={enter}
              placeholder="6-digit code"
              placeholderTextColor={color.hint}
              selectionColor={color.red}
              style={styles.field}
              value={code}
            />
          ) : null}
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {error}
          </Text>
        </View>
      </UiScreen>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  actions: { gap: 10 },
  apple: { height: 48 },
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
  off: { opacity: 0.5 },
  page: { backgroundColor: color.ground, flex: 1 },
  title: { marginTop: 4 },
})
