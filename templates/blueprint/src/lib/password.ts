import { createHash, timingSafeEqual } from 'node:crypto'

import { requireEnv } from '@/lib/env'

function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest()
}

/**
 * Compara a senha digitada com BLUEPRINT_PASSWORD em tempo constante: os dois
 * lados viram SHA-256 (32 bytes), então o tamanho da senha não vaza pelo tempo.
 */
export function isBlueprintPassword(input: string): boolean {
  return timingSafeEqual(
    digest(input),
    digest(requireEnv('BLUEPRINT_PASSWORD')),
  )
}
