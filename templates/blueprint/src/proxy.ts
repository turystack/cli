import { type NextRequest, NextResponse } from 'next/server'

import { isValidSessionToken, SESSION_COOKIE_NAME } from '@/lib/session'

const SIGN_IN_PATH = '/sign-in'

/**
 * Tudo passa por aqui, inclusive `public/` (specs OpenAPI/AsyncAPI e o índice
 * do Pagefind): só a tela de entrada, a rota de login e os assets do Next
 * ficam de fora. Sem BLUEPRINT_SESSION_SECRET a verificação lança e a resposta
 * é 500 — nunca uma página aberta.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl

  if (pathname === SIGN_IN_PATH) {
    return NextResponse.next()
  }

  const signedIn = await isValidSessionToken(
    request.cookies.get(SESSION_COOKIE_NAME)?.value,
  )

  if (signedIn) {
    return NextResponse.next()
  }

  const url = request.nextUrl.clone()
  url.pathname = SIGN_IN_PATH
  url.search = ''
  if (pathname !== '/') {
    url.searchParams.set('next', `${pathname}${search}`)
  }
  return NextResponse.redirect(url)
}

export const config = {
  matcher: [
    '/((?!api/auth/sign-in|_next/static|_next/image).*)',
    // Barra codificada sempre passa pelo código: o `next dev` a decodifica, e
    // `/_next/static/..%2f..%2fopenapi/console.json` entregava `public/`.
    '/(.*%(?:2[fF]|5[cC]).*)',
  ],
}
