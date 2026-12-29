'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'

import { DOCS_TABS } from '@/lib/docs-tabs'

function isActive(pathname: string, href: string): boolean {
  if (pathname === href) {
    return true
  }
  return pathname.startsWith(`${href}/`)
}

export function DocsTabs() {
  const pathname = usePathname()
  const listRef = useRef<HTMLDivElement>(null)
  const activeHref = DOCS_TABS.find(({ href }) =>
    isActive(pathname, href),
  )?.href

  // No celular a linha rola: a aba ativa entra na tela em vez de ficar cortada.
  useEffect(() => {
    const list = listRef.current
    const active = activeHref
      ? list?.querySelector<HTMLElement>(`a[href="${activeHref}"]`)
      : null
    if (!(list && active)) {
      return
    }
    const left = active.offsetLeft - list.offsetLeft
    const right = left + active.offsetWidth
    if (left < list.scrollLeft || right > list.scrollLeft + list.clientWidth) {
      list.scrollLeft = Math.max(0, left - 24)
    }
  }, [
    activeHref,
  ])

  return (
    <nav
      aria-label="Seções da documentação"
      className="docs-tabs"
    >
      <div
        className="docs-tabs__list"
        ref={listRef}
      >
        {DOCS_TABS.map(({ title, href, Icon }) => {
          const active = isActive(pathname, href)
          return (
            <Link
              aria-current={active ? 'page' : undefined}
              className="docs-tabs__tab"
              data-active={active || undefined}
              href={href}
              key={href}
            >
              <Icon
                aria-hidden
                size={14}
                strokeWidth={2}
              />
              {title}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
