/** What you tell people about yourself. `photo` is the name of a file the app keeps. */
export type Profile = { name: string; age: number; bio: string; photo: string }

/** The same, while you are still filling it in. `photo` is where the picture is now. */
export type Draft = { name: string; age: string; bio: string; photo: string | null }

export const ADULT = 18
const OLDEST = 120

export type Part = keyof Draft

/** The parts of the card, from the top down. */
export const PARTS: readonly Part[] = ['photo', 'name', 'age', 'bio']

const done: Record<Part, (draft: Draft) => boolean> = {
  photo: ({ photo }) => !!photo,
  name: ({ name }) => !!name.trim(),
  age: ({ age }) => /^\d+$/.test(age) && Number(age) >= ADULT && Number(age) <= OLDEST,
  bio: ({ bio }) => !!bio.trim(),
}

/** The parts that still need you, from the top of the card down. */
export const unfinished = (draft: Draft) => PARTS.filter((part) => !done[part](draft))

/** The first part that still needs you. */
export const missing = (draft: Draft): Part | null => unfinished(draft)[0] ?? null

/** An age that is written out and too low. One digit may still become two. */
export const tooYoung = (age: string) => age.length > 1 && Number(age) < ADULT

/** Reads what was saved. Anything that is not a whole profile counts as none, so you are asked again. */
export const parseProfile = (text: string): Profile | null => {
  try {
    const { name, age, bio, photo } = JSON.parse(text) as Partial<Profile>
    if (typeof name !== 'string' || typeof age !== 'number' || typeof bio !== 'string' || typeof photo !== 'string')
      return null
    return missing({ name, age: String(age), bio, photo }) ? null : { name, age, bio, photo }
  } catch {
    return null
  }
}
