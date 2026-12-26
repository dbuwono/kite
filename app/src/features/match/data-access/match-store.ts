import { File, Paths } from 'expo-file-system'

import { pack, unpack, type Saved } from '../util/saved'

// One file per account, so signing in as someone else never shows the last person's chats.
const saved = (address: string) => new File(Paths.document, `matches-${address}.json`)

export const readMatches = (address: string): Saved => {
  const file = saved(address)
  return file.exists ? unpack(file.textSync()) : { chats: [], history: [] }
}

export const writeMatches = (address: string, data: Saved) => saved(address).writeSync(pack(data))
