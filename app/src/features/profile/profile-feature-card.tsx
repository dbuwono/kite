import { Image } from 'expo-image'
import { launchImageLibraryAsync } from 'expo-image-picker'
import { Redirect, Stack, useRouter } from 'expo-router'
import { SymbolView } from 'expo-symbols'
import { useEffect, useRef, useState, type ComponentRef } from 'react'
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

import { color, font } from '@/ui/theme'
import { UiGlass } from '@/ui/ui-glass'

import { useProfile } from './data-access/profile-provider'
import { photoUri } from './data-access/profile-store'
import { ProfileUiField } from './ui/profile-ui-field'
import { ADULT, missing, tooYoung, type Draft } from './util/profile'

const BUTTON = 58
// A long name gets smaller, so it stays on one line beside the age.
const nameSize = (name: string) => Math.min(60, Math.floor(430 / Math.max(name.length, 1)))

/** Your own card, which you fill in where people will read it. The first time you must finish it to go on. */
export function ProfileFeatureCard() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const { profile, save } = useProfile()
  const [first] = useState(!profile)
  const [draft, setDraft] = useState<Draft>(() =>
    profile
      ? { name: profile.name, age: String(profile.age), bio: profile.bio, photo: photoUri(profile.photo) }
      : { name: '', age: '', bio: '', photo: null },
  )
  const [writing, setWriting] = useState(false)
  const name = useRef<ComponentRef<typeof TextInput>>(null)
  const age = useRef<ComponentRef<typeof TextInput>>(null)
  const bio = useRef<ComponentRef<typeof TextInput>>(null)

  useEffect(() => {
    const ios = Platform.OS === 'ios'
    const up = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setWriting(true))
    const down = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setWriting(false))
    return () => {
      up.remove()
      down.remove()
    }
  }, [])

  // The other screens open once there is a profile.
  if (first && profile) return <Redirect href="/" />

  const { photo } = draft
  const change = (part: Partial<Draft>) => setDraft((current) => ({ ...current, ...part }))
  const next = missing(draft)
  const young = tooYoung(draft.age)
  const size = nameSize(draft.name)

  const pick = async () => {
    const result = await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 })
    const uri = result.assets?.[0]?.uri
    if (uri) change({ photo: uri })
  }

  const finish = () => {
    if (next === 'photo' || !photo) return pick()
    if (next) return { age, bio, name }[next].current?.focus()
    try {
      save({ ...draft, photo })
    } catch {
      return Alert.alert('Your card was not saved', 'Check that your phone has free space, then try again.')
    }
    if (!first) router.back()
  }

  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={insets.top + 44} style={styles.screen}>
      <Stack.Screen
        options={{
          headerBackButtonDisplayMode: 'minimal',
          headerShadowVisible: false,
          headerShown: true,
          headerStyle: { backgroundColor: color.ground },
          headerTintColor: color.ink,
          headerTitleStyle: { fontFamily: font.heavy, fontSize: 20 },
          title: 'Your card',
        }}
      />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          hidden={!writing}
          onPress={() => Keyboard.dismiss()}
          tintColor={color.red}
          variant="prominent"
        >
          Done
        </Stack.Toolbar.Button>
      </Stack.Toolbar>

      <View style={[styles.card, !photo && styles.empty]}>
        {photo ? (
          <>
            <Image
              accessibilityLabel="Your photo"
              contentFit="cover"
              contentPosition={{ left: '50%', top: '30%' }}
              source={{ uri: photo }}
              style={StyleSheet.absoluteFill}
            />
            <Svg height="100%" pointerEvents="none" style={StyleSheet.absoluteFill} width="100%">
              <Defs>
                <LinearGradient id="cardShade" x1="0" x2="0" y1="0" y2="1">
                  <Stop offset="0.4" stopColor={color.ink} stopOpacity={0} />
                  <Stop offset="0.7" stopColor={color.ink} stopOpacity={0.6} />
                  <Stop offset="1" stopColor={color.ink} stopOpacity={0.92} />
                </LinearGradient>
              </Defs>
              <Rect fill="url(#cardShade)" height="100%" width="100%" />
            </Svg>
            <Pressable
              accessibilityLabel="Change photo"
              accessibilityRole="button"
              onPress={pick}
              style={styles.change}
            >
              {({ pressed }) => (
                <UiGlass dark interactive pressed={pressed} style={styles.camera}>
                  <SymbolView
                    name={{ android: 'photo_camera', ios: 'camera.fill' }}
                    size={22}
                    tintColor={color.white}
                  />
                </UiGlass>
              )}
            </Pressable>
          </>
        ) : (
          <Pressable accessibilityLabel="Add your photo" accessibilityRole="button" onPress={pick} style={styles.add}>
            {({ pressed }) => (
              <>
                {writing ? null : (
                  <SymbolView
                    name={{ android: 'person', ios: 'person.fill' }}
                    size={190}
                    style={styles.person}
                    tintColor={color.blushDeep}
                  />
                )}
                <UiGlass interactive pressed={pressed} style={styles.addPill} tint={color.red}>
                  <SymbolView
                    name={{ android: 'add_photo_alternate', ios: 'photo.badge.plus' }}
                    size={24}
                    tintColor={color.white}
                  />
                  <Text maxFontSizeMultiplier={1.2} style={styles.addText}>
                    Add your photo
                  </Text>
                </UiGlass>
              </>
            )}
          </Pressable>
        )}

        <View style={styles.about}>
          <View style={styles.nameRow}>
            <ProfileUiField
              autoCapitalize="words"
              autoCorrect={false}
              input={name}
              label="Your first name"
              maxLength={20}
              onChangeText={(text) => change({ name: text })}
              onPhoto={!!photo}
              onSubmitEditing={() => age.current?.focus()}
              placeholder="Name"
              returnKeyType="next"
              submitBehavior="submit"
              text={{ ...styles.name, fontSize: size, letterSpacing: size * -0.027 }}
              textContentType="givenName"
              value={draft.name}
            />
            <View style={styles.ageBox}>
              <ProfileUiField
                input={age}
                keyboardType="number-pad"
                label="Your age"
                maxLength={3}
                onChangeText={(text) => change({ age: text.replace(/\D/g, '') })}
                onPhoto={!!photo}
                placeholder="Age"
                text={styles.age}
                value={draft.age}
              />
            </View>
          </View>
          <ProfileUiField
            input={bio}
            label="One line about you"
            maxLength={80}
            multiline
            onChangeText={(text) => change({ bio: text })}
            onPhoto={!!photo}
            placeholder="One line about you"
            returnKeyType="done"
            submitBehavior="blurAndSubmit"
            text={styles.bio}
            value={draft.bio}
          />
        </View>
      </View>

      {young ? (
        <Text accessibilityLiveRegion="polite" style={styles.young}>
          Kite is for people {ADULT} and older.
        </Text>
      ) : null}
      {writing ? (
        <View style={styles.gap} />
      ) : (
        <Pressable
          accessibilityHint={next ? 'Takes you to the part that is still empty' : undefined}
          accessibilityRole="button"
          onPress={finish}
          style={[styles.finish, { marginBottom: insets.bottom + 8 }]}
        >
          {({ pressed }) => (
            <UiGlass interactive pressed={pressed} style={styles.finishPill} tint={next ? undefined : color.red}>
              <Text maxFontSizeMultiplier={1.2} style={[styles.finishText, !next && styles.finishReady]}>
                {first ? 'Start meeting people' : 'Save'}
              </Text>
            </UiGlass>
          )}
        </Pressable>
      )}
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  about: { bottom: 22, gap: 2, left: 24, position: 'absolute', right: 24 },
  add: { ...StyleSheet.absoluteFill, alignItems: 'center', bottom: 130, justifyContent: 'center' },
  addPill: {
    alignItems: 'center',
    borderRadius: 27,
    flexDirection: 'row',
    gap: 10,
    height: 54,
    paddingLeft: 18,
    paddingRight: 22,
  },
  addText: { color: color.white, fontFamily: font.bold, fontSize: 18 },
  age: { fontFamily: font.heavy, fontSize: 26, minWidth: 30 },
  ageBox: { marginTop: 7 },
  bio: { fontFamily: font.body, fontSize: 18, lineHeight: 24, paddingVertical: 8 },
  camera: { alignItems: 'center', borderRadius: 24, height: 48, justifyContent: 'center', width: 48 },
  card: { borderRadius: 40, flex: 1, marginHorizontal: 20, marginTop: 6, overflow: 'hidden' },
  change: { position: 'absolute', right: 16, top: 16 },
  empty: { backgroundColor: color.blush },
  finish: { marginHorizontal: 20, marginTop: 16 },
  finishPill: { alignItems: 'center', borderRadius: BUTTON / 2, height: BUTTON, justifyContent: 'center' },
  finishReady: { color: color.white },
  finishText: { color: color.muted, fontFamily: font.bold, fontSize: 19, letterSpacing: -0.2 },
  gap: { height: 14 },
  name: { fontFamily: font.heavy, height: 76 },
  nameRow: { alignItems: 'flex-start', flexDirection: 'row', gap: 12 },
  person: { marginBottom: -34 },
  screen: { backgroundColor: color.ground, flex: 1 },
  young: { color: color.redShade, fontFamily: font.bold, fontSize: 16, marginTop: 12, textAlign: 'center' },
})
