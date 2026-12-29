import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

/**
 * A barra das páginas fora do docs (Board, Brand, Design): voltar, o título, o
 * que a página controla e, à direita, as ações.
 */
export function PageToolbar({
  actions,
  children,
  title,
}: {
  actions?: ReactNode
  children?: ReactNode
  title: string
}) {
  return (
    <div className="blueprint-toolbar">
      <div className="blueprint-toolbar__row">
        <Link
          className="blueprint-back"
          href="/"
        >
          <ArrowLeft
            aria-hidden
            size={14}
            strokeWidth={2}
          />
          Voltar
        </Link>
        <h1 className="blueprint-toolbar__title">{title}</h1>
        {children}
        {actions ? (
          <div className="blueprint-toolbar__actions">{actions}</div>
        ) : null}
      </div>
    </div>
  )
}
