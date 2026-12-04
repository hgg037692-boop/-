import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: string,
  keylen: number,
  options: { N: number; r: number; p: number },
) => Promise<Buffer>

function cost(): { N: number; r: number; p: number } {
  if (process.env.NODE_ENV === 'test') return { N: 1024, r: 8, p: 1 }
  return { N: 16384, r: 8, p: 1 }
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex')
  const derived = (await scryptAsync(password, salt, 32, cost())) as Buffer
  return `scrypt$${salt}$${derived.toString('hex')}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, salt, hex] = stored.split('$')
  if (algo !== 'scrypt' || !salt || !hex) return false
  const derived = (await scryptAsync(password, salt, 32, cost())) as Buffer
  const expected = Buffer.from(hex, 'hex')
  if (expected.length !== derived.length) return false
  return timingSafeEqual(expected, derived)
}

let dummyHash: string | null = null

export async function dummyPasswordHash(): Promise<string> {
  if (!dummyHash) dummyHash = await hashPassword('not-a-real-password')
  return dummyHash
}
