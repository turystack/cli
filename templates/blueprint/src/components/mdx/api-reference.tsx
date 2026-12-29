'use client'

import dynamic from 'next/dynamic'

/**
 * Scalar só roda no browser (Vue por dentro, lê `window`), então o MDX importa
 * este wrapper e o componente real carrega com `ssr: false`. Enquanto carrega,
 * só o espaço do conteúdo — nenhum aviso piscando a cada clique no menu.
 */
export const ApiReference = dynamic(
  () => import('./api-reference.client').then((mod) => mod.ApiReferenceClient),
  {
    loading: () => <div className="docs-api-reference__pending" />,
    ssr: false,
  },
)
