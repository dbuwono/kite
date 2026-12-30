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
