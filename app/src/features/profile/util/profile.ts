export const SHOWS = ['women', 'men', 'everyone'] as const

/** Who you want to see in Discover. */
export type Show = (typeof SHOWS)[number]

export const GENDERS = ['women', 'men', 'other'] as const

/** Who you count as when others choose who they want to see. */
export type Gender = (typeof GENDERS)[number]

/**
 * What you tell people about yourself, and `show` and `gender`, which only you see. The demo does not need `gender`, so it
 * can be missing. `photo` is the name of a file the app keeps, and `owner` the account that made the card.
 */
export type Profile = {
  name: string
  age: number
  bio: string
  photo: string
  show: Show
  gender?: Gender
  owner?: string
}

/** The same, while you are still filling it in. `photo` is where the picture is now. */
export type Draft = { name: string; age: string; bio: string; photo: string | null; show: Show; gender?: Gender }

export const ADULT = 18
const OLDEST = 120

export type Part = Exclude<keyof Draft, 'gender' | 'show'>

export const PARTS: readonly Part[] = ['photo', 'name', 'age', 'bio']

const done: Record<Part, (draft: Draft) => boolean> = {
  photo: ({ photo }) => !!photo,
  name: ({ name }) => !!name.trim(),
  age: ({ age }) => /^\d+$/.test(age) && Number(age) >= ADULT && Number(age) <= OLDEST,
  bio: ({ bio }) => !!bio.trim(),
}

export const unfinished = (draft: Draft) => PARTS.filter((part) => !done[part](draft))

export const missing = (draft: Draft): Part | null => unfinished(draft)[0] ?? null

/** An age that is written out and too low. One digit may still become two. */
export const tooYoung = (age: string) => age.length > 1 && Number(age) < ADULT

/** Anything not a whole profile counts as none, so you are asked again. */
export const parseProfile = (text: string): Profile | null => {
  try {
    const { name, age, bio, photo, gender: who, owner, show: saved } = JSON.parse(text) as Partial<Profile>
    if (typeof name !== 'string' || typeof age !== 'number' || typeof bio !== 'string' || typeof photo !== 'string')
      return null
    // Cards made before there was a choice show everyone.
    const show = SHOWS.find((each) => each === saved) ?? 'everyone'
    const gender = GENDERS.find((each) => each === who)
    if (missing({ name, age: String(age), bio, photo, show })) return null
    return {
      name,
      age,
      bio,
      photo,
      show,
      ...(gender ? { gender } : {}),
      ...(typeof owner === 'string' ? { owner } : {}),
    }
  } catch {
    return null
  }
}

export const wants = (show: Show, gender: 'women' | 'men') => show === 'everyone' || show === gender
