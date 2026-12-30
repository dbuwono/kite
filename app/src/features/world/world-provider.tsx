import { File, Paths } from 'expo-file-system'
import { createContext, use, useState, type ReactNode } from 'react'

import { apiFor, type Api } from '@/features/chain/api'

/** `demo` is sample people and test money. `real` is people who signed up and USDC. Nothing is shared between them. */
export type World = 'demo' | 'real'

const REAL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787'
const DEMO = process.env.EXPO_PUBLIC_DEMO_API_URL
// Fixed for as long as the app runs, so a call begun in one world can never end in the other.
const apis: Record<World, Api> = { demo: apiFor(DEMO || REAL), real: apiFor(REAL) }

const saved = () => new File(Paths.document, 'world')

const read = (): World | null => {
  // A build that knows no demo has nothing to choose.
  if (!DEMO) return 'real'
  try {
    const text = saved().exists ? saved().textSync() : null
    return text === 'demo' || text === 'real' ? text : null
  } catch {
    return null
  }
}

type Store = {
  /** Null until you have chosen. */
  world: World | null
  choose: (world: World) => void
  api: Api
  /** False in a build that knows no demo. */
  canChoose: boolean
}

const WorldContext = createContext<Store | null>(null)

export function WorldProvider({ children }: { children: ReactNode }) {
  const [world, setWorld] = useState(read)
  const store: Store = {
    world,
    api: apis[world ?? 'real'],
    canChoose: !!DEMO,
    choose: (next) => {
      try {
        saved().writeSync(next)
      } catch {
        // Without space to remember it, the question comes back at the next start.
      }
      setWorld(next)
    },
  }
  return <WorldContext value={store}>{children}</WorldContext>
}

export function useWorld() {
  const store = use(WorldContext)
  if (!store) throw new Error('useWorld needs a WorldProvider above it')
  return store
}

/** Deleting an account happens where sign-ins are kept, whichever world you are in. */
export const realApi = apis.real
