import type { ImageSourcePropType } from 'react-native'

import { deckOrder, samplePeople } from './sample-people'

export type Person = {
  id: string
  name: string
  age: number
  /** One line, on the photo. */
  bio: string
  /** The longer story, under the photo. */
  about: string
  answers: { ask: string; answer: string }[]
  distance: string
  replyRate: string
  photo: ImageSourcePropType
  /** Where the face is, as a share of the photo's width and height. */
  focus: { x: number; y: number }
  /** What this sample person answers, in order. Without lines they never answer. */
  lines: string[]
  likesYou: boolean
}

const byId = new Map(samplePeople.map((person) => [person.id, person]))

export const personOf = (id: string) => byId.get(id)

export const deck = deckOrder.map((id) => byId.get(id)!)

export const you = {
  name: 'Alex',
  age: 27,
  photo: require('@/assets/photos/alex.jpg') as number,
  focus: { x: 0.51, y: 0.34 },
}
