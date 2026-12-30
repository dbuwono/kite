import { expect, test } from 'bun:test'

import { BadCall } from './calls'
import { cleanJpeg } from './photo'

const part = (marker: number, body: string) => {
  const bytes = Buffer.from(body)
  return Buffer.concat([Buffer.from([0xff, marker, 0, bytes.length + 2]), bytes])
}
const START = Buffer.from([0xff, 0xd8])
const END = Buffer.from([0xff, 0xd9])
const base64 = (...parts: Buffer[]) => Buffer.concat(parts).toString('base64')

test('a photo keeps its picture and loses where and when it was taken', () => {
  const picture = [part(0xe0, 'JFIF'), part(0xdb, 'table'), part(0xda, 'scan'), Buffer.from('pixels'), END]
  const raw = base64(START, part(0xe1, 'Exif GPS'), part(0xfe, 'comment'), ...picture, Buffer.from('trailer GPS'))
  expect(cleanJpeg(raw).toString('base64')).toBe(base64(START, ...picture))
})

test('a second picture behind the first goes, and so does what stands between two scans', () => {
  const data = Buffer.from([1, 0xff, 0, 2, 0xff, 0xd3, 3])
  const first = [part(0xda, 'scan'), data]
  const raw = base64(START, ...first, part(0xe1, 'GPS'), ...first, END, START, part(0xe1, 'GPS'), ...first, END)
  expect(cleanJpeg(raw).toString('base64')).toBe(base64(START, ...first, ...first, END))
})

test('a small file that claims to be huge is refused', () => {
  const frame = (side: number) => Buffer.from([0xff, 0xc0, 0, 8, 8, side >> 8, side & 255, 0, 9, 1])
  const file = (side: number) => base64(START, frame(side), part(0xda, 'scan'), END)
  expect(cleanJpeg(file(4096)).length).toBeGreaterThan(0)
  expect(() => cleanJpeg(file(65_000))).toThrow('too large')
})

test('anything that is not a whole JPEG is refused', () => {
  const cut = Buffer.from([0xff, 0xdb, 0xff, 0xff, 1])
  for (const bad of [
    undefined,
    '',
    base64(Buffer.from('<svg onload=x>')),
    base64(START),
    base64(START, cut),
    base64(START, part(0xda, 'scan'), Buffer.from('no end')),
    base64(START, Buffer.from([0xff, 0xdb, 0, 0, 1, 1])),
    'A'.repeat(2_000_000),
  ])
    expect(() => cleanJpeg(bad)).toThrow(BadCall)
})
