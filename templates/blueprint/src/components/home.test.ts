import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import HomePage from '@/app/(standalone)/page'
import { GET } from '@/app/api/design/operations/route'
import { BOARD_LINK, BRAND_LINK, DESIGN_LINK, DOCS_TABS } from '@/lib/docs-tabs'

function home(mode: string): string {
  vi.stubEnv('NODE_ENV', mode)
  return renderToStaticMarkup(createElement(HomePage))
}

describe('the home', () => {
  it('links the Design under next dev, badged Local', () => {
    const html = home('development')

    expect(html).toContain('href="/design"')
    expect(html).not.toContain('data-disabled')
    expect(html.match(/>Local</g)).toHaveLength(1)
  })

  it('keeps the Design in sight in the published build, disabled and with no link', () => {
    const html = home('production')

    expect(html).not.toContain('href="/design"')
    expect(html).toContain('>Design<')
    expect(
      html.match(/<div class="blueprint-choice" data-disabled/g),
    ).toHaveLength(1)
    expect(html.match(/>Local only</g)).toHaveLength(1)
  })

  it('puts the Design last, on the second row of the three-column grid', () => {
    const html = home('development')
    const places = [
      '/overview',
      BOARD_LINK.href,
      BRAND_LINK.href,
      DESIGN_LINK.href,
    ].map((href) => html.indexOf(`href="${href}"`))

    expect(places).not.toContain(-1)
    expect(places).toEqual(places.toSorted((a, b) => a - b))
  })

  it('describes every card in six words at most', () => {
    for (const { description } of [
      ...DOCS_TABS,
      BOARD_LINK,
      BRAND_LINK,
      DESIGN_LINK,
    ]) {
      expect(description.split(' ').length, description).toBeLessThanOrEqual(6)
    }
  })
})

describe('GET /api/design/operations', () => {
  it('is 404 in the published build and for an app that does not exist', async () => {
    const ask = (app: string) =>
      GET(new Request(`http://localhost/api/design/operations?app=${app}`))

    vi.stubEnv('NODE_ENV', 'production')
    expect((await ask('auth')).status).toBe(404)

    vi.stubEnv('NODE_ENV', 'development')
    expect((await ask('../../package')).status).toBe(404)
  })
})
