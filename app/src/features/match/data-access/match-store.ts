import { File, Paths } from 'expo-file-system'

import type { World } from '@/features/world/world-provider'

import { pack, unpack, type Saved } from '../util/saved'

// One file per account and world, so nobody else's chats show and test money never mixes with real.
const saved = (address: string, world: World) =>
  new File(Paths.document, `matches-${world === 'demo' ? 'demo-' : ''}${address}.json`)

export const readMatches = (address: string, world: World): Saved => {
  try {
    const file = saved(address, world)
    return file.exists ? unpack(file.textSync()) : { chats: [], history: [] }
  } catch {
    return { chats: [], history: [] }
  }
}

export const forgetMatches = (address: string) => {
  for (const world of ['demo', 'real'] as const) {
    const file = saved(address, world)
    if (file.exists) file.delete()
  }
}

export const writeMatches = (address: string, world: World, data: Saved) => saved(address, world).writeSync(pack(data))
