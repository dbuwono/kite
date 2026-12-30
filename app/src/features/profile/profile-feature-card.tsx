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

import { color, font } from '@/ui/theme'
import { UiGlass } from '@/ui/ui-glass'
import { useToast } from '@/ui/ui-toast'
import { useWorld } from '@/features/world/world-provider'

import { useProfile } from './data-access/profile-provider'
import { photoUri } from './data-access/profile-store'
import { ProfileUiChoice } from './ui/profile-ui-choice'
import { ProfileUiField } from './ui/profile-ui-field'
import { ProfileUiHint } from './ui/profile-ui-hint'
import { unfinished, type Draft, type Gender, type Part, type Show } from './util/profile'

const SHOW: { name: string; value: Show }[] = [
  { name: 'Women', value: 'women' },
  { name: 'Men', value: 'men' },
  { name: 'Everyone', value: 'everyone' },
]
const IAM: { name: string; value: Gender }[] = [
  { name: 'Woman', value: 'women' },
  { name: 'Man', value: 'men' },
  { name: 'Other', value: 'other' },
]

const BUTTON = 58
// A long name gets smaller, so it stays on one line beside the age.
const nameSize = (name: string) => Math.min(60, Math.floor(430 / Math.max(name.length, 1)))
// Puts the age on the same line as the name, whose letters sit in the middle of a box 76 high.
const ageDrop = (size: number) => (Platform.OS === 'ios' ? 13.8 : 1.6) + size * 0.33

/** The first time, you must finish the card to go on. */
export function ProfileFeatureCard() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const { profile, save } = useProfile()
  const toast = useToast()
  // The demo never shows your card to anyone, so it does not ask.
  const real = useWorld().world === 'real'
  const done = !!profile && (!real || !!profile.gender)
  const [first] = useState(!done)
  const [draft, setDraft] = useState<Draft>(() =>
    profile
      ? {
          name: profile.name,
          age: String(profile.age),
          bio: profile.bio,
          photo: photoUri(profile.photo),
          show: profile.show,
          gender: profile.gender,
        }
      : { name: '', age: '', bio: '', photo: null, show: 'everyone' },
  )
  const [writing, setWriting] = useState(false)
  const [active, setActive] = useState<Part | null>(null)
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
  if (first && done) return <Redirect href="/" />

  const { photo } = draft
  const change = (part: Partial<Draft>) => setDraft((current) => ({ ...current, ...part }))
  const left = unfinished(draft)
  const next = left[0]
  const unsaid = real && !draft.gender
  const field = (part: Part) => ({
    // What is done stays bright. Only the parts still to come step back.
    dim: !!active && active !== part && left.includes(part),
    onBlur: () => setActive((current) => (current === part ? null : current)),
    onFocus: () => setActive(part),
    onPhoto: !!draft.photo,
    writing: active === part,
  })
  const size = nameSize(draft.name)

  const pick = async () => {
    const result = await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 })
    const uri = result.assets?.[0]?.uri
    if (uri) change({ photo: uri })
  }

  const finish = () => {
    if (next === 'photo' || !photo) return pick()
    if (next) return { age, bio, name }[next].current?.focus()
    if (unsaid) return
    try {
      save({ ...draft, photo })
    } catch {
      return Alert.alert('Your card was not saved', 'Check that your phone has free space, then try again.')
    }
    if (first) toast({ detail: 'Your card is ready', title: `Nice to meet you, ${draft.name.trim()}` })
    else router.back()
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
          title: 'About you',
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

      {first || next ? <ProfileUiHint active={active} draft={draft} /> : null}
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
            <View pointerEvents="none" style={styles.shade} />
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
                <UiGlass interactive pressed={pressed} style={styles.plus} tint={color.red}>
                  <View style={styles.shine} />
                  <SymbolView
                    name={{ android: 'add', ios: 'plus' }}
                    size={24}
                    tintColor={color.white}
                    weight="semibold"
                  />
                </UiGlass>
                <Text maxFontSizeMultiplier={1.2} style={styles.addText}>
                  Add your photo
                </Text>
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
              {...field('name')}
              label="Your first name"
              maxLength={20}
              onChangeText={(text) => change({ name: text })}
              onSubmitEditing={() => age.current?.focus()}
              placeholder="Name"
              returnKeyType="next"
              submitBehavior="submit"
              text={{ ...styles.name, fontSize: size, letterSpacing: size * -0.027 }}
              textContentType="givenName"
              value={draft.name}
            />
            {/* A tap picks the whole age. In a number this small the cursor would often land in front of it. */}
            <Pressable
              accessible={false}
              hitSlop={16}
              onPress={() => age.current?.focus()}
              style={{ marginTop: ageDrop(size) }}
            >
              <ProfileUiField
                input={age}
                {...field('age')}
                keyboardType="number-pad"
                label="Your age"
                maxLength={3}
                onChangeText={(text) => change({ age: text.replace(/\D/g, '') })}
                placeholder="Age"
                pointerEvents="none"
                selectTextOnFocus
                text={styles.age}
                value={draft.age}
              />
            </Pressable>
          </View>
          <ProfileUiField
            input={bio}
            {...field('bio')}
            label="One line about you"
            maxLength={80}
            multiline
            onChangeText={(text) => change({ bio: text })}
            placeholder="One line about you"
            returnKeyType="done"
            submitBehavior="blurAndSubmit"
            text={styles.bio}
            value={draft.bio}
          />
        </View>
      </View>

      {writing ? null : (
        <View style={styles.choices}>
          {real ? (
            <ProfileUiChoice
              label="I am"
              onChange={(gender) => change({ gender })}
              options={IAM}
              value={draft.gender}
            />
          ) : null}
          <ProfileUiChoice label="Show me" onChange={(show) => change({ show })} options={SHOW} value={draft.show} />
        </View>
      )}
      {writing ? (
        <View style={styles.gap} />
      ) : (
        <Pressable
          accessibilityHint={next ? 'Takes you to the part that is still empty' : undefined}
          accessibilityRole="button"
          accessibilityState={{ disabled: !next && unsaid }}
          disabled={!next && unsaid}
          onPress={finish}
          style={[styles.finish, { marginBottom: insets.bottom + 8 }]}
        >
          {({ pressed }) => (
            <UiGlass
              interactive
              pressed={pressed}
              style={styles.finishPill}
              tint={next || unsaid ? undefined : color.red}
            >
              <Text maxFontSizeMultiplier={1.2} style={[styles.finishText, !next && !unsaid && styles.finishReady]}>
                {!next && unsaid ? 'Choose who you are' : first ? 'Start meeting people' : 'Save'}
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
  add: { ...StyleSheet.absoluteFill, alignItems: 'center', bottom: 130, gap: 14, justifyContent: 'center' },
  addText: { color: color.ink, fontFamily: font.bold, fontSize: 20 },
  age: { fontFamily: font.heavy, fontSize: 26, minWidth: 30 },
  bio: { fontFamily: font.body, fontSize: 18, lineHeight: 24, paddingVertical: 8 },
  camera: { alignItems: 'center', borderRadius: 24, height: 48, justifyContent: 'center', width: 48 },
  card: { borderRadius: 40, flex: 1, marginHorizontal: 20, marginTop: 6, overflow: 'hidden' },
  change: { position: 'absolute', right: 16, top: 16 },
  choices: { gap: 8, marginTop: 14 },
  empty: { borderColor: color.dash, borderStyle: 'dashed', borderWidth: 2 },
  finish: { marginHorizontal: 20, marginTop: 16 },
  finishPill: { alignItems: 'center', borderRadius: BUTTON / 2, height: BUTTON, justifyContent: 'center' },
  finishReady: { color: color.white },
  finishText: { color: color.muted, fontFamily: font.bold, fontSize: 19, letterSpacing: -0.2 },
  gap: { height: 14 },
  name: { fontFamily: font.heavy, height: 76, paddingTop: 2 },
  nameRow: { alignItems: 'flex-start', flexDirection: 'row', gap: 12 },
  plus: { alignItems: 'center', borderRadius: 30, height: 60, justifyContent: 'center', width: 60 },
  screen: { backgroundColor: color.ground, flex: 1 },
  // Not an SVG, which keeps its old height when the card grows back.
  shade: {
    ...StyleSheet.absoluteFill,
    backgroundImage: 'linear-gradient(rgba(20,20,20,0) 40%, rgba(20,20,20,0.6) 70%, rgba(20,20,20,0.92) 100%)',
  },
  // Real glass has nothing to bend on a white card, so the light on its edge is drawn.
  shine: {
    ...StyleSheet.absoluteFill,
    borderRadius: 30,
    boxShadow:
      'inset 0 1.5px 1.5px rgba(255,255,255,0.6), inset 0 9px 12px -4px rgba(255,255,255,0.32), inset 0 -5px 8px -3px rgba(255,255,255,0.28)',
  },
})
