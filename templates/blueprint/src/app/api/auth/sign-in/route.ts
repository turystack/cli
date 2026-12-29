import { NextResponse } from 'next/server'

import { isBlueprintPassword } from '@/lib/password'
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_TIME_TO_LIVE_SECONDS,
} from '@/lib/session'

/**
 * Recebe `{ password }` da tela de entrada, que chama a cada pausa na
 * digitação. A senha nunca é logada nem ecoada; a recusa é sempre o mesmo
 * 401 sem corpo, sem dizer o que estava errado.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    password?: unknown
  } | null
  const password = body?.password

  if (typeof password !== 'string') {
    return new NextResponse(null, {
      status: 401,
    })
  }

  const validPassword = isBlueprintPassword(password)

  if (!validPassword) {
    return new NextResponse(null, {
      status: 401,
    })
  }

  const response = new NextResponse(null, {
    status: 204,
  })
  response.cookies.set(SESSION_COOKIE_NAME, await createSessionToken(), {
    httpOnly: true,
    maxAge: SESSION_TIME_TO_LIVE_SECONDS,
    path: '/',
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  })
  return response
}
