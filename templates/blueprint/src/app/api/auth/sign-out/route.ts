import { NextResponse } from 'next/server'

import { SESSION_COOKIE_NAME } from '@/lib/session'

export function POST() {
  // Relativo: atrás do proxy, `request.url` traz o endereço interno do servidor.
  const response = new NextResponse(null, {
    headers: {
      location: '/sign-in',
    },
    status: 303,
  })
  response.cookies.delete(SESSION_COOKIE_NAME)
  return response
}
