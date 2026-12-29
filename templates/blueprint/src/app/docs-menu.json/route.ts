import { getPageMap } from 'nextra/page-map'

import { stringifyMenu } from '@/lib/docs-menu'

export const dynamic = 'force-static'

/** O menu inteiro, uma vez só para todas as páginas; a senha é a do `proxy.ts`. */
export async function GET(): Promise<Response> {
  return new Response(stringifyMenu(await getPageMap()), {
    headers: {
      'cache-control': 'private, max-age=31536000, immutable',
      'content-type': 'application/json',
    },
  })
}
