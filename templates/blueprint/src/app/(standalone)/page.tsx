import { BookOpen } from 'lucide-react'
import type { Metadata } from 'next'
import Image from 'next/image'

import { ChoiceCard } from '@/components/choice-card'
import { formatDate, readBoard, STATUSES, summarize } from '@/lib/board'
import { BRAND, BRAND_MARK } from '@/lib/brand'
import { isDesignEnabled, listDesignApps } from '@/lib/design'
import { readableName } from '@/lib/design-page'
import { BOARD_LINK, BRAND_LINK, DESIGN_LINK, DOCS_TABS } from '@/lib/docs-tabs'
import { PROJECT_NAME } from '@/lib/project'

const SWATCHES = [
  ...new Set([
    BRAND.colors.primary,
    BRAND.colors.muted,
    BRAND.colors.border,
    BRAND.colors.background,
  ]),
]

export const metadata: Metadata = {
  title: 'Início',
}

export default function HomePage() {
  const { active, counts, done, percent, updated } = summarize(readBoard())
  const designEnabled = isDesignEnabled()

  return (
    <main className="blueprint-home">
      <header className="blueprint-home__intro">
        <span className="blueprint-home__logo">
          <Image
            alt=""
            height={56}
            priority
            src={BRAND_MARK}
            unoptimized
            width={56}
          />
        </span>
        <div>
          <h1 className="blueprint-home__title">{PROJECT_NAME}</h1>
          <p className="blueprint-home__description">
            Produto e trabalho, num lugar só.
          </p>
        </div>
      </header>

      <div className="blueprint-home__choices">
        <ChoiceCard
          description="O que o produto faz."
          href={DOCS_TABS[0]?.href ?? '/overview'}
          Icon={BookOpen}
          title="Docs"
        >
          <ul className="blueprint-choice__sections">
            {DOCS_TABS.map(({ key, title, Icon }) => (
              <li key={key}>
                <Icon
                  aria-hidden
                  size={13}
                  strokeWidth={2}
                />
                {title}
              </li>
            ))}
          </ul>
        </ChoiceCard>

        <ChoiceCard {...BOARD_LINK}>
          <div className="docs-board blueprint-choice__board">
            <div className="blueprint-choice__progress">
              <span className="blueprint-choice__progress-label">
                <strong>
                  {done} de {active}
                </strong>
                <span>{percent}%</span>
              </span>
              <span
                aria-hidden
                className="docs-board__bar"
              >
                <span
                  style={{
                    width: `${percent}%`,
                  }}
                />
              </span>
            </div>
            <ul className="blueprint-choice__counts">
              {STATUSES.filter((status) => status !== 'superseded').map(
                (status) => (
                  <li
                    data-status={status}
                    key={status}
                  >
                    <strong>{counts.get(status) ?? 0}</strong>
                    <span>{readableName(status)}</span>
                  </li>
                ),
              )}
            </ul>
          </div>
          {updated ? (
            <span className="blueprint-choice__updated">
              Atualizado em {formatDate(updated)}
            </span>
          ) : null}
        </ChoiceCard>

        <ChoiceCard {...BRAND_LINK}>
          <span
            aria-hidden
            className="blueprint-choice__swatches"
          >
            {SWATCHES.map((color) => (
              <span
                key={color}
                style={{
                  background: color,
                }}
              />
            ))}
          </span>
        </ChoiceCard>

        <ChoiceCard
          {...DESIGN_LINK}
          local={{
            enabled: designEnabled,
          }}
        >
          {designEnabled ? (
            <ul className="blueprint-choice__sections">
              {listDesignApps().map(({ name }) => (
                <li key={name}>{readableName(name)}</li>
              ))}
            </ul>
          ) : null}
        </ChoiceCard>
      </div>
    </main>
  )
}
