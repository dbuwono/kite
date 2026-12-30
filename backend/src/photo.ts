import { BadCall } from './calls'

const MOST_BYTES = 900_000

/** Takes a JPEG apart and leaves out everything that is not the picture: phones write the place and time into it. */
export const cleanJpeg = (base64: unknown): Buffer => {
  if (typeof base64 !== 'string' || base64.length > MOST_BYTES * 1.4) throw new BadCall('the photo is too large')
  const raw = Buffer.from(base64, 'base64')
  if (raw.length > MOST_BYTES) throw new BadCall('the photo is too large')
  const bad = () => new BadCall('the photo must be a JPEG')
  if (raw.length < 4 || raw.readUInt16BE(0) !== 0xffd8) throw bad()
  const kept = [raw.subarray(0, 2)]
  let at = 2
  while (at + 4 <= raw.length) {
    if (raw[at] !== 0xff) throw bad()
    const marker = raw[at + 1]!
    const end = at + 2 + raw.readUInt16BE(at + 2)
    if (end > raw.length || end < at + 4) throw bad()
    // From here on it is only picture data. Anything after the end mark is dropped with it.
    if (marker === 0xda) {
      const last = raw.lastIndexOf(Buffer.from([0xff, 0xd9]))
      if (last < end) throw bad()
      return Buffer.concat([...kept, raw.subarray(at, last + 2)])
    }
    // APP1 to APP15 and comments. APP0 and APP14 only say how to read the colours.
    const extra = (marker >= 0xe1 && marker <= 0xef && marker !== 0xee) || marker === 0xfe
    if (!extra) kept.push(raw.subarray(at, end))
    at = end
  }
  throw bad()
}
