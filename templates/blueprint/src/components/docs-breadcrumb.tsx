'use client'

import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { useConfig } from 'nextra-theme-docs'
import { Fragment, type ReactNode } from 'react'

import { firstRoute } from '@/lib/docs-menu'

type PathItem = {
  children?: PathItem[]
  frontMatter?: unknown
  name: string
  route?: string
  title?: ReactNode
}

/**
 * O breadcrumb do docs: cada ancestral leva à primeira página dele, inclusive
 * a aba — o do Nextra não vira link quando o primeiro item da aba é o
 * separador com o nome dela.
 */
export function DocsBreadcrumb() {
  const { activePath, activeThemeContext, activeType } =
    useConfig().normalizePagesResult
  const path = activePath as unknown as PathItem[]

  if (
    !activeThemeContext.breadcrumb ||
    activeType === 'page' ||
    path.length < 2
  ) {
    return null
  }

  return (
    <nav
      aria-label="Breadcrumb"
      className="docs-breadcrumb"
    >
      {path.map((item, index) => {
        const last = index === path.length - 1
        const href = last ? undefined : firstRoute(item)
        return (
          <Fragment key={`${item.route ?? ''}:${item.name}`}>
            {index > 0 ? (
              <ChevronRight
                aria-hidden
                size={14}
              />
            ) : null}
            {href ? (
              <Link
                className="docs-breadcrumb__link"
                href={href}
              >
                {item.title}
              </Link>
            ) : (
              <span
                aria-current={last ? 'page' : undefined}
                className="docs-breadcrumb__current"
              >
                {item.title}
              </span>
            )}
          </Fragment>
        )
      })}
    </nav>
  )
}
