import { createHash } from 'node:crypto'

import { Search } from 'nextra/components'
import { getPageMap } from 'nextra/page-map'
import { LastUpdated, Navbar } from 'nextra-theme-docs'
import type { ReactNode } from 'react'
import { preload } from 'react-dom'

import { Brand } from '@/components/brand'
import { DocsFrame } from '@/components/docs-frame'
import { DocsTabs } from '@/components/docs-tabs'
import { SidebarScroll } from '@/components/sidebar-scroll'
import { SignOutButton } from '@/components/sign-out-button'
import { ThemeToggle } from '@/components/theme-toggle'
import {
  DOCS_MENU_PATH,
  shareRenderedMenu,
  stringifyMenu,
} from '@/lib/docs-menu'

export default async function DocsLayout({
  children,
}: {
  children: ReactNode
}) {
  const menu = stringifyMenu(await getPageMap())
  shareRenderedMenu(menu)

  // A versão no endereço deixa o navegador guardar o menu para sempre e faz o
  // `next dev` buscar de novo quando uma página entra ou muda de título.
  const version = createHash('sha256').update(menu).digest('hex').slice(0, 12)
  const menuUrl = `${DOCS_MENU_PATH}?v=${version}`
  preload(menuUrl, {
    as: 'fetch',
    crossOrigin: 'anonymous',
  })

  const navbar = (
    <div className="blueprint-header">
      <Navbar logo={<Brand />}>
        <ThemeToggle />
        <SignOutButton />
      </Navbar>
      <DocsTabs />
      <SidebarScroll />
    </div>
  )

  return (
    <DocsFrame
      copyPageButton={false}
      darkMode={false}
      editLink={null}
      feedback={{
        content: null,
      }}
      footer={null}
      lastUpdated={<LastUpdated locale="pt-BR">Atualizado em</LastUpdated>}
      menuUrl={menuUrl}
      navbar={navbar}
      search={
        <Search
          emptyResult="Nenhum resultado encontrado."
          errorText="Não foi possível carregar o índice de busca."
          loading="Carregando…"
          placeholder="Buscar na documentação…"
        />
      }
      sidebar={{
        autoCollapse: false,
        defaultMenuCollapseLevel: 2,
      }}
      toc={{
        backToTop: 'Voltar ao topo',
        title: 'Nesta página',
      }}
    >
      {children}
    </DocsFrame>
  )
}
