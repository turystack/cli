import { ArrowRight, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

/**
 * Um cartão da entrada. Com `local`, a página só existe no `next dev`, em
 * qualquer máquina: fora dele o cartão continua à vista, desligado, e não leva
 * a lugar nenhum.
 */
export function ChoiceCard({
  children,
  description,
  href,
  Icon,
  local,
  title,
}: {
  children?: ReactNode
  description: string
  href: string
  Icon: LucideIcon
  local?: {
    enabled: boolean
  }
  title: string
}) {
  const disabled = local?.enabled === false
  const content = (
    <>
      {local ? (
        <span className="blueprint-choice__badge">
          {disabled ? 'Local only' : 'Local'}
        </span>
      ) : null}
      <span
        aria-hidden
        className="blueprint-choice__icon"
      >
        <Icon
          size={20}
          strokeWidth={1.75}
        />
      </span>
      <span className="blueprint-choice__title">
        {title}
        {disabled ? null : (
          <ArrowRight
            aria-hidden
            className="blueprint-choice__arrow"
            size={16}
            strokeWidth={2}
          />
        )}
      </span>
      <span className="blueprint-choice__description">{description}</span>
      {disabled ? null : children}
    </>
  )

  return disabled ? (
    <div
      className="blueprint-choice"
      data-disabled
    >
      {content}
    </div>
  ) : (
    <Link
      className="blueprint-choice"
      href={href}
    >
      {content}
    </Link>
  )
}
