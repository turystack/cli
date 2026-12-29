'use client'

import type { PageMapItem } from 'nextra'
import { useFSRoute } from 'nextra/hooks'
import { Layout } from 'nextra-theme-docs'
import {
  type ComponentProps,
  use,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react'

import { centerActiveItem } from '@/components/sidebar-scroll'
import { openBranchMenu, parseMenu, renderedMenu } from '@/lib/docs-menu'

let loaded:
  | {
      menu: Promise<PageMapItem[]>
      url: string
    }
  | undefined

async function readMenu(url: string): Promise<PageMapItem[]> {
  if (typeof window === 'undefined') {
    return parseMenu(renderedMenu())
  }
  const response = await fetch(url)
  return parseMenu(await response.text())
}

function loadMenu(url: string): Promise<PageMapItem[]> {
  if (loaded?.url !== url) {
    loaded = {
      menu: readMenu(url),
      url,
    }
  }
  return loaded.menu
}

const subscribe = () => () => undefined

type DocsFrameProps = Omit<ComponentProps<typeof Layout>, 'pageMap'> & {
  menuUrl: string
}

/**
 * O Layout do Nextra sem o menu nos dados da página: passado como prop por um
 * server component, ele iria inteiro em cada HTML e em cada RSC. O HTML sai só
 * com o ramo aberto, e o resto entra assim que a página hidrata.
 */
export function DocsFrame({ menuUrl, ...props }: DocsFrameProps) {
  const menu = use(loadMenu(menuUrl))
  const route = useFSRoute()
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
  const pageMap = useMemo(
    () => (hydrated ? menu : openBranchMenu(menu, route)),
    [
      hydrated,
      menu,
      route,
    ],
  )

  // O Nextra centraliza o item da página ainda com o menu curto; o resto entra
  // acima dele e o tira da vista.
  const grew = useRef(!hydrated)
  useEffect(() => {
    if (hydrated && grew.current) {
      grew.current = false
      centerActiveItem()
    }
  }, [
    hydrated,
  ])

  return (
    <Layout
      {...props}
      pageMap={pageMap}
    />
  )
}
