import { ed25519 } from '@noble/curves/ed25519'
import { bytesToHex } from '@noble/curves/utils'

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

/** A Stellar address: one byte for its kind, the key, and a CRC16 of both, in base32. */
const addressOf = (key: Uint8Array) => {
  const bytes = [6 << 3, ...key]
  let crc = 0
  for (const byte of bytes) {
    crc ^= byte << 8
    for (let i = 0; i < 8; i++) crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff
  }
  const bits = [...bytes, crc & 0xff, crc >> 8].map((b) => b.toString(2).padStart(8, '0')).join('')
  return bits.replace(/.{5}/g, (five) => ALPHABET[parseInt(five, 2)]!)
}

/**
 * The demo signs with a key of its own, so nothing its backend asks for can ever move real money. Made from who you
 * are, so it is the same on your next phone. That is far too weak for real money, and fine for money worth nothing.
 */
export const demoWallet = (person: string) => {
  const seed = ed25519.CURVE.hash(new TextEncoder().encode(`kite demo ${person}`)).slice(0, 32)
  return {
    address: addressOf(ed25519.getPublicKey(seed)),
    sign: (payload: string) => bytesToHex(ed25519.sign(payload, seed)),
  }
}
