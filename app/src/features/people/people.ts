import type { PersonResponse } from '@kite/sdk'
import type { ImageSourcePropType } from 'react-native'

import { cardLine } from '@/features/match/util/match-copy'

import { kmLine, whereLine, type Place } from './distance'
import { deckOrder, samplePeople } from './sample-people'

/** Someone you can meet. For a real person `id` is their Stellar account. */
export type Person = {
  id: string
  name: string
  age: number
  /** One line, on the photo. */
  bio: string
  /** How they treated the people before you, in words. */
  says: string
  photo: ImageSourcePropType
  /** Where the face is, as a share of the photo's width and height. */
  focus: { x: number; y: number }
  /** How far away a real person is. Null when one of you does not share a place. */
  km?: number | null
  /** Only sample people have a story. */
  sample?: Story
}

type Story = {
  gender: 'women' | 'men'
  /** The longer story, under the photo. */
  about: string
  answers: { ask: string; answer: string }[]
  home: { city: string; at: Place }
  /** What this sample person answers, in order. Past the last line they answer with a wave. */
  lines: string[]
  likesYou: boolean
}

/** A sample person as they are written down. */
export type Sample = Omit<Person, 'km' | 'sample' | 'says'> & Story & { replyRate: string }

const fromSample = ({ about, answers, gender, home, likesYou, lines, replyRate, ...person }: Sample): Person => ({
  ...person,
  says: `Replies ${replyRate} of the time`,
  sample: { about, answers, gender, home, likesYou, lines },
})

const byId = new Map(samplePeople.map((person) => [person.id, fromSample(person)]))

export const sampleOf = (id: string) => byId.get(id)

export const deck = deckOrder.map((id) => byId.get(id)!)

/** Who a sample match can be with: the ones who like you back, in the order Discover shows them. */
export const matchable = deck.filter((person) => person.sample?.likesYou).map((person) => person.id)

export const isAccount = (id: string) => /^G[A-Z2-7]{55}$/.test(id)

// Nobody has marked where a real face is. Most portraits have it a little above the middle.
const FOCUS = { x: 0.5, y: 0.38 }

export const fromBackend = (found: PersonResponse, photoAt: (id: string) => ImageSourcePropType): Person => ({
  id: found.account,
  name: found.name,
  age: found.age,
  bio: found.bio,
  says: cardLine(found.record),
  photo: photoAt(found.photo),
  focus: FOCUS,
  km: found.km,
})

export const SOMEONE: ImageSourcePropType = require('@/assets/images/someone.png')

/** Someone you still have money or history with, who left Kite or whom one of you blocked. */
export const nobody = (id: string): Person => ({
  id,
  name: 'Someone',
  age: 0,
  bio: '',
  says: '',
  photo: SOMEONE,
  focus: { x: 0.5, y: 0.5 },
})

/** Where someone is, or null when that is not known. */
export const whereOf = ({ km, sample }: Person, me: Place | null) =>
  sample ? whereLine(sample.home, me) : typeof km === 'number' ? kmLine(km) : null
