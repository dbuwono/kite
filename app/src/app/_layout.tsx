import { BricolageGrotesque_500Medium } from '@expo-google-fonts/bricolage-grotesque/500Medium'
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold'
import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque/800ExtraBold'
import { MonaSans_700Bold } from '@expo-google-fonts/mona-sans/700Bold'
import { useFonts } from 'expo-font'
import { isLiquidGlassAvailable } from 'expo-glass-effect'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'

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
      <ProfileProvider>
        <MatchProvider>
          <UiToastProvider>
            <StatusBar style="dark" />
            <Screens />
          </UiToastProvider>
        </MatchProvider>
      </ProfileProvider>
    </GestureHandlerRootView>
  )
}

/** Your own card comes first. Everything else opens once it is made. */
function Screens() {
  const { profile } = useProfile()
  return (
    <Stack screenOptions={{ contentStyle: { backgroundColor: color.ground }, headerShown: false }}>
      <Stack.Protected guard={!!profile}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="chat/[id]" />
        <Stack.Screen name="vanished/[id]" />
        <Stack.Screen name="matched/[id]" options={{ animation: 'fade' }} />
        <Stack.Screen
          name="goodbye/[id]"
          options={{
            // See-through, so iOS shows its own glass sheet.
            contentStyle: { backgroundColor: isLiquidGlassAvailable() ? 'transparent' : color.ground },
            presentation: 'formSheet',
            sheetAllowedDetents: 'fitToContents',
            sheetCornerRadius: isLiquidGlassAvailable() ? undefined : 32,
            sheetGrabberVisible: true,
          }}
        />
      </Stack.Protected>
      <Stack.Screen name="card" />
    </Stack>
  )
}
