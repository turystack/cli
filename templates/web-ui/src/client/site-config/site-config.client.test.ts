import { describe, expect, it, vi } from 'vitest'

import { loadSiteConfig, siteConfig } from '@/client/site-config/site-config.client.js'

const CONFIG = {
  apiBaseUrl: 'https://api.dev.acme.com',
  origins: {
    __ROLE_APP__: 'https://dev-__ROLE_APP__.acme.com',
  },
  stage: 'dev',
}

function serve(body: unknown, status = 200) {
  const fetch = vi.fn(
    async () =>
      new Response(JSON.stringify(body), {
        status,
      }),
  )

  vi.stubGlobal('fetch', fetch)

  return fetch
}

describe('the site config', () => {
  it('refuses to answer before it is loaded', () => {
    expect(() => siteConfig()).toThrow('siteConfig() before loadSiteConfig()')
  })

  it('reads /config.json fresh, and answers what it read', async () => {
    const fetch = serve(CONFIG)

    await expect(loadSiteConfig()).resolves.toEqual(CONFIG)
    expect(fetch).toHaveBeenCalledWith('/config.json', {
      cache: 'no-store',
      signal: expect.any(AbortSignal),
    })
    expect(siteConfig()).toEqual(CONFIG)
  })

  it('fails the boot on a file the infra did not write', async () => {
    serve({
      ...CONFIG,
      apiBaseUrl: '/api',
    })

    await expect(loadSiteConfig()).rejects.toThrow(
      'apiBaseUrl is not an absolute URL',
    )
  })

  it('fails the boot when the site has no file', async () => {
    serve({}, 404)

    await expect(loadSiteConfig()).rejects.toThrow('/config.json answered 404')
  })
})
