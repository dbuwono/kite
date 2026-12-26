export type Person = {
  id: string
  name: string
  age: number
  away: string
  rate: string
  bio: string
  /** Where the face floats in the hero, in % of the sky, and how wide it is in px. */
  x: number
  y: number
  size: number
}

// The same sample people as the app. Nobody here is real.
export const people: Person[] = [
  {
    id: 'theo',
    name: 'Theo',
    age: 32,
    away: '3 km',
    rate: '94%',
    bio: 'Pastry chef. Up at four, asleep by nine.',
    x: 11,
    y: 25,
    size: 84,
  },
  {
    id: 'nadia',
    name: 'Nadia',
    age: 33,
    away: '6 km',
    rate: '88%',
    bio: 'Park walks, long lunches, bad puns.',
    x: 25,
    y: 15,
    size: 58,
  },
  {
    id: 'joon',
    name: 'Joon',
    age: 30,
    away: '2 km',
    rate: '95%',
    bio: 'Bookseller. I judge covers, not people.',
    x: 6,
    y: 53,
    size: 62,
  },
  {
    id: 'sari',
    name: 'Sari',
    age: 29,
    away: '5 km',
    rate: '97%',
    bio: 'Radio host. I laugh before the joke ends.',
    x: 16,
    y: 78,
    size: 96,
  },
  {
    id: 'lin',
    name: 'Lin',
    age: 30,
    away: '2 km',
    rate: '96%',
    bio: 'Product designer. I get lost on hikes, mostly on purpose.',
    x: 88,
    y: 27,
    size: 88,
  },
  {
    id: 'nils',
    name: 'Nils',
    age: 34,
    away: '11 km',
    rate: '85%',
    bio: 'Ski teacher in winter, carpenter in summer.',
    x: 94,
    y: 53,
    size: 60,
  },
  {
    id: 'zuri',
    name: 'Zuri',
    age: 30,
    away: '3 km',
    rate: '98%',
    bio: 'Basketball coach. I talk trash, kindly.',
    x: 85,
    y: 76,
    size: 92,
  },
]

export type Cloud = {
  id: string
  x: number
  y: number
  w: number
  h: number
  at: number
  to: [x: number, y: number, turn: number]
}

// Each cloud is its own sheet of paper: where it sits in the 2048 by 1152 scene, the corner it holds on to,
// when it comes loose, and where it goes (in % of the sky, and degrees).
export const clouds: Cloud[] = [
  { id: 'top-1', x: 540, y: -260, w: 505, h: 430, at: 0.05, to: [-14, -60, -16] },
  { id: 'top-2', x: 930, y: -260, w: 500, h: 350, at: 0.1, to: [8, -55, 14] },
  { id: 'left', x: -250, y: 270, w: 580, h: 640, at: 0.07, to: [-55, 6, -20] },
  { id: 'right-1', x: 1835, y: 270, w: 465, h: 420, at: 0.11, to: [45, -8, 22] },
  { id: 'right-2', x: 1780, y: 655, w: 520, h: 410, at: 0.06, to: [50, 14, 18] },
  { id: 'low-1', x: 510, y: 970, w: 460, h: 480, at: 0.09, to: [-10, 60, -14] },
  { id: 'low-2', x: 850, y: 995, w: 580, h: 470, at: 0.03, to: [4, 60, 10] },
  { id: 'low-3', x: 1210, y: 1023, w: 440, h: 427, at: 0.12, to: [12, 60, 16] },
  { id: 'corner-1', x: -250, y: -260, w: 880, h: 600, at: 0.02, to: [-60, -42, -18] },
  { id: 'corner-2', x: 1250, y: -260, w: 1050, h: 770, at: 0.08, to: [66, -58, 16] },
  { id: 'corner-3', x: -250, y: 743, w: 995, h: 707, at: 0.05, to: [-66, 50, 14] },
  { id: 'corner-4', x: 1370, y: 785, w: 930, h: 665, at: 0, to: [64, 56, -16] },
]

// Lines the sample people say in the app.
export const said: [id: string, text: string][] = [
  ['theo', 'Almond croissant, every time.'],
  ['sari', 'What song is in your head right now?'],
  ['lin', 'I like people who admit it.'],
  ['theo', 'Early dinner? Very early?'],
  ['sari', 'Humming counts.'],
  ['lin', 'There is a place by the river.'],
  ['theo', 'I will bring you one and you can judge.'],
  ['sari', 'First coffee is on me.'],
  ['lin', 'Saturday, around ten?'],
  ['zuri', 'Loser buys the smoothies.'],
  ['joon', 'I judge covers, not people.'],
  ['nadia', 'Long lunch or short walk?'],
]
