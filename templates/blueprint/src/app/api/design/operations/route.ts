import { isDesignEnabled, listDesignApps } from '@/lib/design'
import { readDesignOperations } from '@/lib/design-operations'

export const dynamic = 'force-dynamic'

export async function GET(request: Request): Promise<Response> {
  const enabled = isDesignEnabled()
  const wanted = new URL(request.url).searchParams.get('app')
  const app = enabled
    ? listDesignApps().find(({ name }) => name === wanted)
    : undefined

  if (!app) {
    return new Response('Not found', {
      status: 404,
    })
  }

  return Response.json(await readDesignOperations(app.name), {
    headers: {
      'cache-control': 'no-store',
    },
  })
}
