import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

export function Cards({ children }: { children: ReactNode }) {
  return <div className="docs-cards">{children}</div>
}

type CardProps = {
  children?: ReactNode
  href?: string
  title: ReactNode
}

export function Card({ title, href, children }: CardProps) {
  const body = (
    <>
      <span className="docs-card__title">
        {title}
        {href ? (
          <ArrowRight
            aria-hidden
            className="docs-card__arrow"
            size={14}
            strokeWidth={2}
          />
        ) : null}
      </span>
      {children ? (
        <span className="docs-card__description">{children}</span>
      ) : null}
    </>
  )

  if (!href) {
    return <div className="docs-card">{body}</div>
  }

  return (
    <Link
      className="docs-card"
      data-link
      href={href}
    >
      {body}
    </Link>
  )
}
