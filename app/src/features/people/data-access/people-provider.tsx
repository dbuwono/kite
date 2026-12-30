import type { PairResponse, PersonResponse } from '@kite/sdk'
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react'
import { AppState, type ImageSourcePropType } from 'react-native'

import { useAccount } from '@/features/account/account-provider'
import { plainWords } from '@/features/chain/words'
import { useProfile } from '@/features/profile/data-access/profile-provider'
import type { Profile } from '@/features/profile/util/profile'
import { wants } from '@/features/profile/util/profile'
import { useWorld, type World } from '@/features/world/world-provider'
import { useToast } from '@/ui/ui-toast'

import { rough, type Place } from '../distance'
import { deck, fromBackend, isAccount, nobody, sampleOf, SOMEONE, type Person } from '../people'
import { photoToSend, readPeople, writePeople } from './people-store'

type PhotoAt = (id: string) => ImageSourcePropType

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
  /** Null after a no to sharing it. */
  locate: (place: Place | null) => void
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
  const toast = useToast()
  const [people, setPeople] = useState<PersonResponse[] | null>(null)
  const [pairs, setPairs] = useState<PairResponse[]>(() => (address ? readPeople(address).pairs : []))
  const [problem, setProblem] = useState<string | null>(null)
  const [place, setPlace] = useState<Place | null>(() => (address && readPeople(address).place) || null)
  const [photoAt, setPhotoAt] = useState<PhotoAt>(() => () => SOMEONE)
  const [attempt, setAttempt] = useState(0)
  const [carded, setCarded] = useState(() => !!address && !!readPeople(address).sent)
  // Chosen on this phone while an older list was still on its way.
  const chosen = useRef(new Set<string>())
  const missing = useRef(true)

  // The same way to the photos must stay the same value, or every pass would draw everything again.
  const reach = async () => {
    const at = await api.photosFrom()
    setPhotoAt((before: PhotoAt) => (JSON.stringify(before('')) === JSON.stringify(at('')) ? before : at))
  }
  const loadPairs = async (who: string) => {
    const [found] = await Promise.all([api.pairs(), reach()])
    if (JSON.stringify(readPeople(who).pairs) !== JSON.stringify(found))
      writePeople(who, { ...readPeople(who), pairs: found })
    setPairs((before) => (JSON.stringify(before) === JSON.stringify(found) ? before : found))
  }
  const loadPeople = async () => {
    const [all] = await Promise.all([api.people(), reach()])
    const found = all.filter((p) => !chosen.current.has(p.account))
    missing.current = false
    setProblem(null)
    // New people go behind the ones already there, so the card you are holding never changes.
    setPeople((before) => {
      const known = (before ?? []).flatMap((p) => found.find((f) => f.account === p.account) ?? [])
      return [...known, ...found.filter((p) => !known.includes(p))]
    })
  }

  /** Sends your card, unless the backend has this very one: it takes only so many a day. */
  const sendCard = async (who: string, mine: Profile, at: Place | null) => {
    const { age, bio, gender, name, photo, show } = mine
    const card = { who, age, bio, gender: gender!, name, show, ...(at ? { place: at } : {}) }
    const sent = JSON.stringify([card, photo])
    const before = readPeople(who)
    if (before.sent === sent) return
    const withPhoto = async () => api.saveCard({ ...card, photo: await photoToSend(photo) })
    if (before.sentPhoto !== photo) await withPhoto()
    // Our note can be older than what the backend has, for example after the account was deleted and made again.
    else await api.saveCard(card).catch((e) => (String(e).includes('needs a photo') ? withPhoto() : Promise.reject(e)))
    writePeople(who, { ...readPeople(who), place: at, sent, sentPhoto: photo })
  }

  // One after the other, so an older card can never land after a newer one.
  const saving = useRef<Promise<unknown>>(Promise.resolve())
  const saveCard = (who: string, mine: Profile, at: Place | null) => {
    const sent = saving.current.catch(() => null).then(() => sendCard(who, mine, at))
    saving.current = sent
    return sent
  }

  const start = async (who: string, mine: Profile) => {
    const known = !!readPeople(who).sent
    await saveCard(who, mine, place).catch((e) => {
      // The backend still has your last card, so meeting people goes on.
      if (!known) throw e
      toast({ detail: plainWords(e), title: 'Others still see your last card' })
    })
    const load = () => Promise.all([loadPeople(), loadPairs(who)])
    await load().catch(async (e) => {
      if (!String(e).includes('make your card first')) throw e
      writePeople(who, { pairs: [] })
      await saveCard(who, mine, place)
      await load()
    })
  }

  useEffect(() => {
    if (!address || !profile?.gender) return
    let gone = false
    start(address, profile).then(
      () => !gone && setCarded(true),
      (e) => !gone && setProblem(plainWords(e)),
    )
    return () => {
      gone = true
    }
    // Only another card, place or person, or asking again, starts this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address, attempt, place?.latitude, place?.longitude, profile])

  useEffect(() => {
    if (!address || !carded) return
    const timer = setInterval(() => {
      if (AppState.currentState !== 'active') return
      loadPairs(address).catch(() => null)
      if (missing.current) loadPeople().catch(() => null)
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
    locate: (at) => setPlace(at && rough(at)),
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
