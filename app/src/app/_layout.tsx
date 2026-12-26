import { BricolageGrotesque_500Medium } from '@expo-google-fonts/bricolage-grotesque/500Medium'
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold'
import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque/800ExtraBold'
import { MonaSans_700Bold } from '@expo-google-fonts/mona-sans/700Bold'
import { useFonts } from 'expo-font'
import { isLiquidGlassAvailable } from 'expo-glass-effect'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect, type ReactNode } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'

import { AccountProvider, useAccount } from '@/features/account/account-provider'
import { MatchProvider } from '@/features/match/data-access/match-provider'
import { ProfileProvider, useProfile } from '@/features/profile/data-access/profile-provider'
import { color } from '@/ui/theme'
import { UiToastProvider } from '@/ui/ui-toast'

SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const [loaded, error] = useFonts({
    BricolageGrotesque_500Medium,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    MonaSans_700Bold,
  })
  const ready = loaded || !!error

  useEffect(() => {
    if (ready) SplashScreen.hideAsync()
  }, [ready])

  if (!ready) return null
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AccountProvider>
        <ProfileProvider>
          <UiToastProvider>
            <Matches>
              <StatusBar style="dark" />
              <Screens />
            </Matches>
          </UiToastProvider>
        </ProfileProvider>
      </AccountProvider>
    </GestureHandlerRootView>
  )
}

/** A new account starts with its own chats and money, never the last person's. */
function Matches({ children }: { children: ReactNode }) {
  const { address } = useAccount()
  return <MatchProvider key={address ?? 'nobody'}>{children}</MatchProvider>
}

/** A sheet over the page it belongs to, as tall as what is in it. */
const sheet = () =>
  ({
    // See-through, so iOS shows its own glass sheet.
    contentStyle: { backgroundColor: isLiquidGlassAvailable() ? 'transparent' : color.ground },
    presentation: 'formSheet',
    sheetAllowedDetents: 'fitToContents',
    sheetCornerRadius: isLiquidGlassAvailable() ? undefined : 32,
    sheetGrabberVisible: true,
  }) as const

/** Sign in first, then your own card. Everything else opens once both are done. */
function Screens() {
  const { profile } = useProfile()
  const { address, ready } = useAccount()
  if (!ready) return null
  return (
    <Stack screenOptions={{ contentStyle: { backgroundColor: color.ground }, headerShown: false }}>
      <Stack.Protected guard={!address}>
        <Stack.Screen name="login" />
      </Stack.Protected>
      <Stack.Protected guard={!!address && !!profile}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="chat/[id]" />
        <Stack.Screen name="vanished/[id]" />
        <Stack.Screen name="matched/[id]" options={{ animation: 'fade' }} />
        <Stack.Screen name="goodbye/[id]" options={sheet()} />
        <Stack.Screen name="withdraw" options={sheet()} />
      </Stack.Protected>
      <Stack.Protected guard={!!address}>
        <Stack.Screen name="card" />
      </Stack.Protected>
    </Stack>
  )
}
