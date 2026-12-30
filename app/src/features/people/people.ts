import type { ImageSourcePropType } from 'react-native'

import type { Place } from './distance'
import { deckOrder, samplePeople } from './sample-people'

export type Person = {
  id: string
  name: string
  age: number
  gender: 'women' | 'men'
  /** One line, on the photo. */
  bio: string
  /** The longer story, under the photo. */
  about: string
  answers: { ask: string; answer: string }[]
  home: { city: string; at: Place }
  replyRate: string
  photo: ImageSourcePropType
  /** Where the face is, as a share of the photo's width and height. */
  focus: { x: number; y: number }
  /** What this sample person answers, in order. Past the last line they answer with a wave. */
  lines: string[]
  likesYou: boolean
}

const byId = new Map(samplePeople.map((person) => [person.id, person]))

export const personOf = (id: string) => byId.get(id)

export const deck = deckOrder.map((id) => byId.get(id)!)

/** Who a match can be with: the people who like you back, in the order Discover shows them. */
export const matchable = deck.filter((person) => person.likesYou).map((person) => person.id)
