import { createContext, use, useState, type ReactNode } from 'react'

import { useAccount } from '@/features/account/account-provider'

import type { Draft, Profile } from '../util/profile'
import { claimProfile, forgetProfile, photoUri, readProfile, writeProfile } from './profile-store'

type Store = {
  /** Null until you have made your card. */
  profile: Profile | null
  save: (draft: Draft & { photo: string }) => void
  /** Takes your card and its photo off this phone. */
  forget: () => void
}

const ProfileContext = createContext<Store | null>(null)

/** Your own profile, as this phone keeps it. Only the world of real people sends it on. */
export function ProfileProvider({ children }: { children: ReactNode }) {
  const [kept, setProfile] = useState(readProfile)
  // The first is the same in both worlds. The next person on this phone must not go out with your card.
  const owner = useAccount().accounts[0]
  const profile = kept?.owner && owner && kept.owner !== owner ? null : kept
  // Once, and before anything is drawn with it. React starts this render over with the new value.
  if (owner && kept && !kept.owner) setProfile(claimProfile(kept, owner))
  const store: Store = {
    profile,
    save: (draft) => setProfile(writeProfile(draft, kept, owner)),
    forget: () => {
      forgetProfile()
      setProfile(null)
    },
  }
  return <ProfileContext value={store}>{children}</ProfileContext>
}

export function useProfile() {
  const store = use(ProfileContext)
  if (!store) throw new Error('useProfile needs a ProfileProvider above it')
  return store
}

// Nobody has marked where your face is, so show most of the photo, a little above its middle.
const FACE = { focus: { x: 0.5, y: 0.42 }, zoom: 1.2 }

export function useMe() {
  const { profile } = useProfile()
  if (!profile) throw new Error('useMe needs a finished profile')
  const { age, name, photo, show } = profile
  return { age, face: { ...FACE, source: { uri: photoUri(photo) } }, name, show }
}
