import type { ImageSourcePropType } from 'react-native'

export type Person = {
  id: string
  name: string
  age: number
  bio: string
  distance: string
  replyRate: string
  photo: ImageSourcePropType
  /** Where the face is, as a share of the photo's width and height. */
  focus: { x: number; y: number }
  /** What this sample person answers, in order. Without lines they never answer. */
  lines: string[]
  likesYou: boolean
}

// Sample people. The portraits are generated; nobody here is real.
const list: Person[] = [
  {
    id: 'lin',
    name: 'Lin',
    age: 30,
    bio: 'Product designer. I get lost on hikes, mostly on purpose.',
    distance: '2 km away',
    replyRate: '96%',
    photo: require('@/assets/photos/lin.jpg'),
    focus: { x: 0.44, y: 0.35 },
    lines: [
      'Hi! You picked a good day to match.',
      'Ha, I took a wrong turn once. Best view of the trip.',
      'Not on purpose, no.',
      'I like people who admit it.',
      'Tell me more?',
      'Okay, that is a good answer.',
      'Do you drink coffee or are you wrong?',
      'There is a place by the river.',
      'Saturday, around ten?',
      'Deal. See you there.',
    ],
    likesYou: true,
  },
  {
    id: 'nadia',
    name: 'Nadia',
    age: 33,
    bio: 'Park walks, long lunches, bad puns.',
    distance: '6 km away',
    replyRate: '88%',
    photo: require('@/assets/photos/nadia.jpg'),
    focus: { x: 0.46, y: 0.36 },
    lines: [],
    likesYou: false,
  },
  {
    id: 'maya',
    name: 'Maya',
    age: 28,
    bio: 'Ceramics teacher. Ask me about the wonky mug.',
    distance: '4 km away',
    replyRate: '91%',
    photo: require('@/assets/photos/maya.jpg'),
    focus: { x: 0.49, y: 0.34 },
    lines: [],
    likesYou: true,
  },
  {
    id: 'sam',
    name: 'Sam',
    age: 31,
    bio: 'By the sea, usually.',
    distance: '9 km away',
    replyRate: '62%',
    photo: require('@/assets/photos/sam.jpg'),
    focus: { x: 0.5, y: 0.33 },
    lines: [],
    likesYou: true,
  },
]

const byId = new Map(list.map((person) => [person.id, person]))

export const personOf = (id: string) => byId.get(id)

export const deck = ['lin', 'nadia'].map((id) => byId.get(id)!)

export const you = { name: 'Alex', photo: require('@/assets/photos/alex.jpg') as number, focus: { x: 0.51, y: 0.34 } }
