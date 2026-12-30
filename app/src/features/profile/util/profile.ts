export const SHOWS = ['women', 'men', 'everyone'] as const

/** Who you want to see in Discover. */
export type Show = (typeof SHOWS)[number]

/** What you tell people about yourself, and `show`, which only you see. `photo` is the name of a file the app keeps. */
export type Profile = { name: string; age: number; bio: string; photo: string; show: Show }

/** The same, while you are still filling it in. `photo` is where the picture is now. */
export type Draft = { name: string; age: string; bio: string; photo: string | null; show: Show }

export const ADULT = 18
const OLDEST = 120

export type Part = Exclude<keyof Draft, 'show'>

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
    const { name, age, bio, photo, show: saved } = JSON.parse(text) as Partial<Profile>
    if (typeof name !== 'string' || typeof age !== 'number' || typeof bio !== 'string' || typeof photo !== 'string')
      return null
    // Cards made before there was a choice show everyone.
    const show = SHOWS.find((each) => each === saved) ?? 'everyone'
    return missing({ name, age: String(age), bio, photo, show }) ? null : { name, age, bio, photo, show }
  } catch {
    return null
  }
}

export const wants = (show: Show, gender: 'women' | 'men') => show === 'everyone' || show === gender
