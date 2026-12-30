import { File, Paths } from 'expo-file-system'

import { pack, unpack, type Saved } from '../util/saved'

// One file per account, so signing in as someone else never shows the last person's chats.
const saved = (address: string) => new File(Paths.document, `matches-${address}.json`)

export const readMatches = (address: string): Saved => {
  try {
    const file = saved(address)
    return file.exists ? unpack(file.textSync()) : { chats: [], history: [] }
  } catch {
    return { chats: [], history: [] }
  }
}

export const forgetMatches = (address: string) => {
  const file = saved(address)
  if (file.exists) file.delete()
}

export const writeMatches = (address: string, data: Saved) => saved(address).writeSync(pack(data))
