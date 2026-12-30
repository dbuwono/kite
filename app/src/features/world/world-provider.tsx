import { File, Paths } from 'expo-file-system'
import { createContext, use, useRef, useState, type ReactNode } from 'react'

import { apiFor, type Api } from '@/features/chain/api'

import { NOBODY, startIn, type World } from './util/world'

export type { World }

const REAL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787'
const given = process.env.EXPO_PUBLIC_DEMO_API_URL
// An address the demo cannot use must not stop the real app from starting.
const DEMO = given && (__DEV__ || given.startsWith('https://')) ? given : null
// Fixed for as long as the app runs, so a call begun in one world can never end in the other.
const apis: Record<World, Api> = { demo: apiFor(DEMO ?? REAL), real: apiFor(REAL) }

const saved = () => new File(Paths.document, 'world')

const read = () => {
  try {
    const files = Paths.document.list().map((entry) => entry.name)
    return startIn(!!DEMO, saved().exists ? saved().textSync() : null, files)
  } catch {
    return startIn(!!DEMO, null, [])
  }
}

type Store = {
  /** Null until you have chosen. */
  world: World | null
  /** Does nothing while `busy`. Null forgets the choice. */
  choose: (world: World | null) => void
  /** Something with money is still on its way. What it leaves behind is only noted in the world it began in. */
  busy: boolean
  /** Runs a job and keeps you in this world until it is over. */
  hold: <T>(job: () => Promise<T>) => Promise<T>
  api: Api
  /** False in a build that knows no demo. */
  canChoose: boolean
}

const WorldContext = createContext<Store | null>(null)

export function WorldProvider({ children }: { children: ReactNode }) {
  const [world, setWorld] = useState(read)
  // Counted in a ref as well: a tap can come before the screen has redrawn.
  const running = useRef(0)
  const [busy, setBusy] = useState(false)
  const count = (step: number) => {
    running.current += step
    setBusy(running.current > 0)
  }
  const store: Store = {
    world,
    api: apis[world ?? 'real'],
    busy,
    canChoose: !!DEMO,
    choose: (next) => {
      if (next && running.current) return
      try {
        saved().writeSync(next ?? NOBODY)
      } catch {
        // Without space to remember it, the question comes back at the next start.
      }
      setWorld(next ?? (DEMO ? null : 'real'))
    },
    hold: async (job) => {
      count(1)
      try {
        return await job()
      } finally {
        count(-1)
      }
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
