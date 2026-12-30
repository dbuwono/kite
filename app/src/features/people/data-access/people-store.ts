import type { PairResponse } from '@kite/sdk'
import { File, Paths } from 'expo-file-system'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'

import { photoUri } from '@/features/profile/data-access/profile-store'

/** `sentPhoto` is the name of the photo the backend has. `pairs` names your chats before the first answer is in. */
type Kept = { sentPhoto?: string; pairs: PairResponse[] }

const kept = (address: string) => new File(Paths.document, `people-${address}.json`)

export const readPeople = (address: string): Kept => {
  try {
    const file = kept(address)
    return file.exists ? (JSON.parse(file.textSync()) as Kept) : { pairs: [] }
  } catch {
    return { pairs: [] }
  }
}

export const writePeople = (address: string, data: Kept) => kept(address).writeSync(JSON.stringify(data))

export const forgetPeople = (address: string) => {
  const file = kept(address)
  if (file.exists) file.delete()
}

// As wide as the largest phone shows it.
const WIDTH = 1080

/** Your photo as a JPEG small enough to send, in base64. */
export const photoToSend = async (name: string) => {
  const picture = await ImageManipulator.manipulate(photoUri(name)).resize({ width: WIDTH }).renderAsync()
  const { base64 } = await picture.saveAsync({ base64: true, compress: 0.75, format: SaveFormat.JPEG })
  if (!base64) throw new Error('the photo could not be read')
  return base64
}
