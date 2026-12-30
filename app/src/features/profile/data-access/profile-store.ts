import { File, Paths } from 'expo-file-system'

import { parseProfile, type Draft, type Profile } from '../util/profile'

const saved = () => new File(Paths.document, 'profile.json')

/** iOS moves the app's folder when it updates, so only the name of the photo is saved, never its path. */
export const photoUri = (name: string) => new File(Paths.document, name).uri

/** Null when there is no profile yet, or when its photo is gone. */
export const readProfile = (): Profile | null => {
  const file = saved()
  if (!file.exists) return null
  const profile = parseProfile(file.textSync())
  return profile && new File(Paths.document, profile.photo).exists ? profile : null
}

/** Cards from older versions do not say whose they are. The person who is signed in then is the one who made it. */
export const claimProfile = (profile: Profile, owner: string): Profile => {
  const claimed = { ...profile, owner }
  saved().writeSync(JSON.stringify(claimed))
  return claimed
}

/** Saves a finished card. A new photo is copied in, because the picker only lends it. */
export const writeProfile = (draft: Draft & { photo: string }, before: Profile | null, owner?: string): Profile => {
  const kept = before && photoUri(before.photo) === draft.photo ? before.photo : null
  const photo = kept ?? `photo-${Date.now()}.jpg`
  if (!kept) new File(draft.photo).copySync(new File(Paths.document, photo))
  const { gender, show } = draft
  const profile = { name: draft.name.trim(), age: Number(draft.age), bio: draft.bio.trim(), photo, show, gender, owner }
  saved().writeSync(JSON.stringify(profile))
  if (before && !kept) {
    const old = new File(Paths.document, before.photo)
    if (old.exists) old.delete()
  }
  return profile
}

/** Reads the card again, so a photo changed a moment ago goes too. */
export const forgetProfile = () => {
  const profile = readProfile()
  for (const file of [saved(), ...(profile ? [new File(Paths.document, profile.photo)] : [])])
    if (file.exists) file.delete()
}
