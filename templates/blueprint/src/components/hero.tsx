import Link from 'next/link'
import type { ReactNode } from 'react'

import { DOCS_TABS } from '@/lib/docs-tabs'
import { PROJECT_NAME } from '@/lib/project'

type HeroProps = {
  description?: ReactNode
  /** Aba em que o hero está; ela não aparece entre os atalhos. */
  current?: string
}

/** Entrada do docs: o nome do projeto, a frase do produto e um atalho por aba. */
export function Hero({ description, current = 'overview' }: HeroProps) {
  const sections = DOCS_TABS.filter((tab) => tab.key !== current)

  return (
    <header className="docs-hero">
      <div className="docs-hero__intro">
        <h1 className="docs-hero__title">{PROJECT_NAME}</h1>
        {description ? (
          <p className="docs-hero__description">{description}</p>
        ) : null}
      </div>
      <nav
        aria-label="Seções da documentação"
        className="docs-hero__sections"
      >
        {sections.map(({ key, href, title, description: blurb, Icon }) => (
          <Link
            className="docs-section-card"
            data-section={key}
            href={href}
            key={key}
          >
            <span
              aria-hidden
              className="docs-section-card__icon"
            >
              <Icon
                size={18}
                strokeWidth={1.75}
              />
            </span>
            <span className="docs-section-card__title">{title}</span>
            <span className="docs-section-card__description">{blurb}</span>
          </Link>
        ))}
      </nav>
    </header>
  )
}
