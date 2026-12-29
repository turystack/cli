import type { PageMapItem } from 'nextra'
import { normalizePages } from 'nextra/normalize-pages'
import { isValidElement, type ReactNode } from 'react'

import { EndpointTitle } from '@/components/endpoint-title'

export const DOCS_MENU_PATH = '/docs-menu.json'

type MenuItem = {
  children?: MenuItem[]
  frontMatter?: unknown
  name: string
  route?: string
  title?: ReactNode
}

/**
 * O menu inteiro em JSON. O título de uma operação é um elemento React, que o
 * JSON perderia: viajam só as props dele.
 */
export function stringifyMenu(menu: PageMapItem[]): string {
  return JSON.stringify(menu, (_key, value: unknown) => {
    const isElement = isValidElement(value)
    if (!isElement) {
      return value
    }
    if (value.type !== EndpointTitle) {
      throw new Error('Título em JSX no _meta só com <EndpointTitle>.')
    }
    return {
      endpoint: value.props,
    }
  })
}

export function parseMenu(json: string): PageMapItem[] {
  return JSON.parse(json, (_key, value) =>
    value?.endpoint ? EndpointTitle(value.endpoint) : value,
  )
}

const rendered = globalThis as typeof globalThis & {
  docsMenu?: string
}

/**
 * Entrega o menu do server component ao HTML do client component, que rodam no
 * mesmo processo em grafos de módulos separados. Como prop, ele iria inteiro
 * nos dados de cada página; importado no client component, sairia em
 * `_next/static`, que abre sem senha.
 */
export function shareRenderedMenu(json: string): void {
  rendered.docsMenu = json
}

export function renderedMenu(): string {
  if (rendered.docsMenu === undefined) {
    throw new Error('O layout do docs não entregou o menu antes do HTML.')
  }
  return rendered.docsMenu
}

/** A primeira página de um item do menu, ele mesmo ou a mais próxima dentro dele. */
export function firstRoute(item: MenuItem): string | undefined {
  if (item.frontMatter !== undefined && item.route) {
    return item.route
  }
  for (const child of item.children ?? []) {
    const route = firstRoute(child)
    if (route) {
      return route
    }
  }
  return undefined
}

function isWithin(route: string, folder: string): boolean {
  return route === folder || route.startsWith(`${folder}/`)
}

function openBranch(
  items: PageMapItem[],
  route: string,
  linked: string[],
): PageMapItem[] {
  return items.flatMap((item): PageMapItem[] => {
    if (!('children' in item)) {
      return [
        item,
      ]
    }
    if (isWithin(route, item.route)) {
      return [
        {
          ...item,
          children: openBranch(item.children, route, linked),
        },
      ]
    }
    const inside = linked.filter((link) => isWithin(link, item.route))
    if (inside.length === 0) {
      return []
    }
    return [
      {
        ...item,
        children: openBranch(item.children, route, inside).filter(
          (child) =>
            !('route' in child) ||
            inside.some((link) => isWithin(link, child.route)),
        ),
      },
    ]
  })
}

/**
 * O menu que vai no HTML de cada página: só o ramo aberto. Fora dele ficam as
 * páginas que a trilha e o anterior/próximo citam, para os dois já saírem certos.
 */
export function openBranchMenu(
  menu: PageMapItem[],
  route: string,
): PageMapItem[] {
  const { activeIndex, activePath, flatDocsDirectories } = normalizePages({
    list: menu,
    route,
  })
  const linked = [
    flatDocsDirectories[activeIndex - 1]?.route,
    flatDocsDirectories[activeIndex + 1]?.route,
    ...(activePath as MenuItem[]).map(firstRoute),
  ].filter((link) => link !== undefined)

  return openBranch(menu, route, linked)
}
