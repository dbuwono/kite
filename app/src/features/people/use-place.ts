import * as Location from 'expo-location'
import { useEffect, useState } from 'react'

import type { Place } from './distance'

const read = async (): Promise<Place | null> => {
  // Asks once. After a no, the phone answers for you and shows nothing.
  if (!(await Location.requestForegroundPermissionsAsync()).granted) return null
  const found =
    (await Location.getLastKnownPositionAsync({ maxAge: 3 * 3600_000 })) ??
    (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low, mayShowUserSettingsDialog: false }))
  return { latitude: found.coords.latitude, longitude: found.coords.longitude }
}

/** Where this phone is, roughly. Undefined until the phone has said, and null after a no. It is never saved, and only leaves the phone rounded, for real people. */
export function usePlace(ask: boolean) {
  const [place, setPlace] = useState<Place | null | undefined>(undefined)
  useEffect(() => {
    if (!ask) return
    let gone = false
    read().then(
      (found) => !gone && setPlace(found),
      // Location can be switched off for the whole phone. The city still shows.
      () => null,
    )
    return () => {
      gone = true
    }
  }, [ask])
  return place
}
