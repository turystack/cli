import type { ReactNode } from 'react'

/** Um bloco do painel lateral do Board: o título, a contagem e o conteúdo. */
export function PanelSection({
  children,
  count,
  title,
}: {
  children: ReactNode
  count?: number
  title: string
}) {
  return (
    <section>
      <h3 className="docs-board__section-title">
        {title}
        {count ? <span>{count}</span> : null}
      </h3>
      {children}
    </section>
  )
}
