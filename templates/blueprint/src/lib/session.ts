import { jwtVerify, SignJWT } from 'jose'

import { requireEnv } from '@/lib/env'
import { PROJECT_SLUG } from '@/lib/project'

export const SESSION_COOKIE_NAME = `${PROJECT_SLUG}_blueprint_session`
export const SESSION_TIME_TO_LIVE_SECONDS = 60 * 60 * 24 * 7

const SUBJECT = 'blueprint'

function sessionSecret(): Uint8Array {
  return new TextEncoder().encode(requireEnv('BLUEPRINT_SESSION_SECRET'))
}

export function createSessionToken(): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({
      alg: 'HS256',
    })
    .setSubject(SUBJECT)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TIME_TO_LIVE_SECONDS}s`)
    .sign(sessionSecret())
}

/**
 * Verdadeiro só para um JWT HS256 assinado com o BLUEPRINT_SESSION_SECRET e
 * não expirado.
 */
export async function isValidSessionToken(
  token: string | undefined,
): Promise<boolean> {
  if (!token) {
    return false
  }
  const secret = sessionSecret()
  try {
    const { payload } = await jwtVerify(token, secret, {
      algorithms: [
        'HS256',
      ],
      subject: SUBJECT,
    })
    return payload.sub === SUBJECT
  } catch {
    return false
  }
}

const LOCAL_ORIGIN = 'http://blueprint.invalid'

/**
 * Devolve o caminho interno pedido, ou `/`. Quem decide é a URL já resolvida,
 * como o navegador faz: ele apaga tabulação e quebra de linha e troca `\` por
 * `/`, então `/<tab>/host` parece um caminho e abre outro site.
 */
export function safeNextPath(next: unknown): string {
  if (typeof next !== 'string' || !next.startsWith('/')) {
    return '/'
  }
  const url = URL.parse(next, LOCAL_ORIGIN)
  if (url?.origin !== LOCAL_ORIGIN) {
    return '/'
  }
  const path = `${url.pathname}${url.search}${url.hash}`
  // `/.//host` fica na origem e resolve para `//host`, que já não é um caminho.
  return path.startsWith('//') ? '/' : path
}
