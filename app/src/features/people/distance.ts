export type Place = { latitude: number; longitude: number }

const EARTH_KM = 6371
const rad = (degrees: number) => (degrees * Math.PI) / 180

export const kmBetween = (a: Place, b: Place) => {
  const h =
    Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(rad(b.longitude - a.longitude) / 2) ** 2
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

const away = (km: number) => {
  const step = km < 1000 ? 10 : 100
  return `${String(Math.round(km / step) * step).replace(/\B(?=(\d{3})+$)/g, ',')} km away`
}

export const kmLine = (km: number) => (km < 25 ? 'Near you' : away(km))

/** Rounded to about ten kilometres. Nothing finer ever leaves the phone. */
export const rough = ({ latitude, longitude }: Place): Place => ({
  latitude: Math.round(latitude * 10) / 10,
  longitude: Math.round(longitude * 10) / 10,
})

/** The phone only gives a rough place and people have only a city, so the number is never finer than that. */
export const whereLine = (home: { city: string; at: Place }, me: Place | null) => {
  if (!me) return home.city
  const km = kmBetween(me, home.at)
  if (km < 25) return `${home.city}, near you`
  return `${home.city}, ${away(km)}`
}
