import { BadCall } from './calls'

const MOST_BYTES = 900_000
/** A small file can claim to be huge, and the phones that open it would run out of memory. */
const MOST_PIXELS = 4096

/**
 * Takes a JPEG apart and leaves out everything that is not the picture: phones write the place and time into it. Some
 * put a second picture behind the first one, with a place of its own, so this stops at the first end.
 */
export const cleanJpeg = (base64: unknown): Buffer => {
  if (typeof base64 !== 'string' || base64.length > MOST_BYTES * 1.4) throw new BadCall('the photo is too large')
  const raw = Buffer.from(base64, 'base64')
  if (raw.length > MOST_BYTES) throw new BadCall('the photo is too large')
  const bad = () => new BadCall('the photo must be a JPEG')
  if (raw.length < 4 || raw.readUInt16BE(0) !== 0xffd8) throw bad()
  const kept = [raw.subarray(0, 2)]
  let at = 2
  let scans = 0
  while (at + 2 <= raw.length) {
    if (raw[at] !== 0xff) throw bad()
    const marker = raw[at + 1]!
    if (marker === 0xd9) {
      if (!scans) throw bad()
      return Buffer.concat([...kept, raw.subarray(at, at + 2)])
    }
    // Any number of these may stand before a marker.
    if (marker === 0xff) {
      at++
      continue
    }
    if (at + 4 > raw.length) throw bad()
    let end = at + 2 + raw.readUInt16BE(at + 2)
    if (end > raw.length || end < at + 4) throw bad()
    const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)
    if (isFrame && (end < at + 9 || Math.max(raw.readUInt16BE(at + 5), raw.readUInt16BE(at + 7)) > MOST_PIXELS))
      throw new BadCall('the photo is too large')
    if (marker === 0xda) {
      scans++
      // Picture data runs to the next marker. A zero or a restart after the 255 still belongs to it.
      while (end + 1 < raw.length && !(raw[end] === 0xff && raw[end + 1] !== 0 && (raw[end + 1]! & 0xf8) !== 0xd0))
        end++
    }
    // APP1 to APP15 and comments. APP0 and APP14 only say how to read the colours.
    const extra = (marker >= 0xe1 && marker <= 0xef && marker !== 0xee) || marker === 0xfe
    if (!extra) kept.push(raw.subarray(at, end))
    at = end
  }
  throw bad()
}
