import type { PairResponse, PersonResponse } from '@kite/sdk'
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react'
import { AppState } from 'react-native'

import { useAccount } from '@/features/account/account-provider'
import { plainWords } from '@/features/chain/words'
import { useProfile } from '@/features/profile/data-access/profile-provider'
import type { Profile } from '@/features/profile/util/profile'
import { wants } from '@/features/profile/util/profile'
import { useWorld, type World } from '@/features/world/world-provider'

import { rough, type Place } from '../distance'
import { deck, fromBackend, isAccount, nobody, sampleOf, type Person } from '../people'
import { photoToSend, readPeople, writePeople } from './people-store'

const PAIRS_MS = 15_000
/** Fewer than this left to look at, and more are asked for. */
const FEW = 5

type Store = {
  /** Who to show in Discover, in order. Null until the first answer. */
  people: Person[] | null
  /** Why there is no answer, in words that can be shown. */
  problem: string | null
  /** The real people who like you back, newest first. */
  pairs: Person[]
  personOf: (id: string) => Person | undefined
  /** Notes your choice. Resolves to whether you both said yes. */
  choose: (person: Person, yes: boolean) => Promise<boolean>
  /** Brings back the people you passed on. */
  again: () => void
  retry: () => void
  /** Looks for new people when there is nobody left to show. */
  refresh: () => void
  locate: (place: Place) => void
  /** Hides you from each other for good. */
  block: (id: string) => Promise<void>
  report: (id: string, reason: string) => Promise<void>
}

const PeopleContext = createContext<Store | null>(null)

/** The demo has its sample people on the phone. Real people come from the backend. */
export function PeopleProvider({ children, world }: { children: ReactNode; world: World }) {
  return world === 'demo' ? <Samples>{children}</Samples> : <Real>{children}</Real>
}

const nothing = async () => undefined

function Samples({ children }: { children: ReactNode }) {
  const { profile } = useProfile()
  const [passed, setPassed] = useState<string[]>([])
  const store: Store = {
    people: deck.filter(({ id, sample }) => wants(profile?.show ?? 'everyone', sample!.gender) && !passed.includes(id)),
    problem: null,
    pairs: [],
    personOf: sampleOf,
    choose: async ({ id, sample }, yes) => {
      if (yes && sample?.likesYou) return true
      setPassed((all) => [...all, id])
      return false
    },
    again: () => setPassed([]),
    retry: () => undefined,
    refresh: () => undefined,
    locate: () => undefined,
    block: nothing,
    report: nothing,
  }
  return <PeopleContext value={store}>{children}</PeopleContext>
}

function Real({ children }: { children: ReactNode }) {
  const { api } = useWorld()
  const { address } = useAccount()
  const { profile } = useProfile()
  const [people, setPeople] = useState<PersonResponse[] | null>(null)
  const [pairs, setPairs] = useState<PairResponse[]>(() => (address ? readPeople(address).pairs : []))
  const [problem, setProblem] = useState<string | null>(null)
  const [place, setPlace] = useState<Place | null>(null)
  const [photoAt, setPhotoAt] = useState(() => (id: string) => ({ uri: id }))
  const [attempt, setAttempt] = useState(0)
  const [carded, setCarded] = useState(false)
  // Chosen on this phone while an older list was still on its way.
  const chosen = useRef(new Set<string>())

  const loadPairs = async (who: string) => {
    const [found, at] = [await api.pairs(), await api.photosFrom()]
    setPhotoAt(() => at)
    setPairs((before) => (JSON.stringify(before) === JSON.stringify(found) ? before : found))
    writePeople(who, { ...readPeople(who), pairs: found })
  }
  const loadPeople = async () => {
    const [found, at] = [await api.people(), await api.photosFrom()]
    setPhotoAt(() => at)
    setPeople(found.filter((p) => !chosen.current.has(p.account)))
  }

  const saveCard = async (who: string, mine: Profile, at: Place | null) => {
    const { age, bio, gender, name, photo, show } = mine
    const card = { who, age, bio, gender: gender!, name, show, ...(at ? { place: at } : {}) }
    const withPhoto = async () => api.saveCard({ ...card, photo: await photoToSend(photo) })
    if (readPeople(who).sentPhoto !== photo) await withPhoto()
    // Our note can be older than what the backend has, for example after the account was deleted and made again.
    else await api.saveCard(card).catch((e) => (String(e).includes('needs a photo') ? withPhoto() : Promise.reject(e)))
    writePeople(who, { ...readPeople(who), sentPhoto: photo })
  }

  useEffect(() => {
    if (!address || !profile?.gender) return
    let gone = false
    saveCard(address, profile, place)
      .then(async () => {
        if (gone) return
        setCarded(true)
        await Promise.all([loadPeople(), loadPairs(address)])
        setProblem(null)
      })
      .catch((e) => !gone && setProblem(plainWords(e)))
    return () => {
      gone = true
    }
    // Only another card, place or person, or asking again, sends it once more.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address, attempt, place?.latitude, place?.longitude, profile])

  useEffect(() => {
    if (!address || !carded) return
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') loadPairs(address).catch(() => null)
    }, PAIRS_MS)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address, carded])

  const drop = (id: string) => {
    chosen.current.add(id)
    setPeople((all) => all && all.filter((p) => p.account !== id))
  }
  const store: Store = {
    people: people && people.map((p) => fromBackend(p, photoAt)),
    problem,
    pairs: pairs.map((p) => fromBackend(p, photoAt)),
    personOf: (id) => {
      const found = pairs.find((p) => p.account === id) ?? people?.find((p) => p.account === id)
      return found ? fromBackend(found, photoAt) : (sampleOf(id) ?? (isAccount(id) ? nobody(id) : undefined))
    },
    choose: async ({ id }, yes) => {
      const left = (people?.length ?? 0) - 1
      const back = people
      drop(id)
      try {
        const { matched } = await api.like(id, yes)
        if (matched && address) await loadPairs(address).catch(() => null)
        if (left < FEW) loadPeople().catch(() => null)
        return matched
      } catch (e) {
        chosen.current.delete(id)
        const same = back?.find((p) => p.account === id)
        if (same) setPeople((all) => [same, ...(all ?? []).filter((p) => p.account !== id)])
        throw e
      }
    },
    again: () => {
      chosen.current.clear()
      api
        .peopleAgain()
        .then(loadPeople)
        .catch((e) => setProblem(plainWords(e)))
    },
    retry: () => {
      setProblem(null)
      setAttempt((n) => n + 1)
    },
    refresh: () => void (people?.length === 0 && loadPeople().catch(() => null)),
    locate: (at) => setPlace(rough(at)),
    block: async (id) => {
      await api.block(id)
      drop(id)
      setPairs((all) => all.filter((p) => p.account !== id))
      if (address) loadPairs(address).catch(() => null)
    },
    report: async (id, reason) => void (await api.report(id, reason)),
  }
  return <PeopleContext value={store}>{children}</PeopleContext>
}

export function usePeople() {
  const store = use(PeopleContext)
  if (!store) throw new Error('usePeople needs a PeopleProvider above it')
  return store
}
