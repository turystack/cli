import type { PageMapItem } from 'nextra'
import { normalizePages } from 'nextra/normalize-pages'
import { createElement } from 'react'
import { describe, expect, it } from 'vitest'

import { EndpointTitle } from '@/components/endpoint-title'
import {
  firstRoute,
  openBranchMenu,
  parseMenu,
  stringifyMenu,
} from '@/lib/docs-menu'

function page(route: string): PageMapItem {
  const name = route.split('/').at(-1) ?? ''
  return {
    frontMatter: {
      title: name,
    },
    name,
    route,
    title: name,
  } as PageMapItem
}

function folder(route: string, children: PageMapItem[]): PageMapItem {
  const name = route.split('/').at(-1) ?? ''
  return {
    children,
    name,
    route,
    title: name,
  } as PageMapItem
}

const MENU: PageMapItem[] = [
  {
    data: {
      api: {
        type: 'page',
      },
      domains: {
        type: 'page',
      },
    },
  },
  folder('/domains', [
    page('/domains/iam'),
  ]),
  folder('/api', [
    folder('/api/auth', [
      page('/api/auth/sign-in'),
      page('/api/auth/sign-out'),
    ]),
    folder('/api/console', [
      page('/api/console/list'),
      page('/api/console/get'),
    ]),
    folder('/api/member', [
      page('/api/member/list'),
      page('/api/member/get'),
    ]),
    folder('/api/webhooks', [
      page('/api/webhooks/stripe'),
    ]),
  ]),
]

function routes(items: PageMapItem[]): string[] {
  return items.flatMap((item) => {
    if ('children' in item) {
      return routes(item.children)
    }
    return 'route' in item
      ? [
          item.route,
        ]
      : []
  })
}

function around(menu: PageMapItem[], route: string) {
  const { activeIndex, activePath, flatDocsDirectories } = normalizePages({
    list: menu,
    route,
  })
  return {
    next: flatDocsDirectories[activeIndex + 1]?.route,
    previous: flatDocsDirectories[activeIndex - 1]?.route,
    trail: activePath.map((item) => [
      item.route,
      firstRoute(item),
    ]),
  }
}

describe('openBranchMenu', () => {
  it('keeps the open branch and only the pages the page links to', () => {
    expect(routes(openBranchMenu(MENU, '/api/console/list'))).toEqual([
      '/api/auth/sign-in',
      '/api/auth/sign-out',
      '/api/console/list',
      '/api/console/get',
    ])
  })

  it.each(routes(MENU))(
    'gives %s the same trail, previous and next page as the whole menu',
    (route) => {
      expect(around(openBranchMenu(MENU, route), route)).toEqual(
        around(MENU, route),
      )
    },
  )
})

describe('stringifyMenu', () => {
  it('carries the endpoint title through JSON', () => {
    const props = {
      method: 'GET',
      title: 'List',
    }
    const [item] = parseMenu(
      stringifyMenu([
        {
          name: 'list',
          route: '/list',
          title: createElement(EndpointTitle, props),
        } as PageMapItem,
      ]),
    )

    expect(item).toEqual({
      name: 'list',
      route: '/list',
      title: EndpointTitle(props),
    })
  })

  it('refuses a title in any other element', () => {
    expect(() =>
      stringifyMenu([
        {
          name: 'list',
          route: '/list',
          title: createElement('b'),
        } as PageMapItem,
      ]),
    ).toThrow('<EndpointTitle>')
  })
})
