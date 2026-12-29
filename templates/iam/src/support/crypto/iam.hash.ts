import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const derive = promisify(scrypt) as (
  secret: string,
  salt: Buffer,
  keylen: number,
) => Promise<Buffer>

const KEY_LENGTH = 64
const SALT_LENGTH = 16

/** Hashes a secret with a salt of its own, and returns the two together. */
export async function hash(secret: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH)
  const key = await derive(secret, salt, KEY_LENGTH)

  return `${salt.toString('hex')}:${key.toString('hex')}`
}

/** Compares a secret against a stored hash in time that does not depend on the answer. */
export async function verify(
  secret: string,
  stored: string | null,
): Promise<boolean> {
  if (stored === null) {
    return false
  }

  const [salt, key] = stored.split(':')

  if (!salt || !key) {
    return false
  }

  const expected = Buffer.from(key, 'hex')
  const actual = await derive(secret, Buffer.from(salt, 'hex'), KEY_LENGTH)

  if (expected.length !== actual.length) {
    return false
  }

  return timingSafeEqual(expected, actual)
}
