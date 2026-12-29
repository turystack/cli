import {
  CircleCheck,
  CircleX,
  Info,
  Lightbulb,
  type LucideIcon,
  TriangleAlert,
} from 'lucide-react'
import type { ReactNode } from 'react'

const CALLOUT = {
  error: {
    Icon: CircleX,
    tone: 'error',
  },
  idea: {
    Icon: Lightbulb,
    tone: 'idea',
  },
  info: {
    Icon: Info,
    tone: 'info',
  },
  success: {
    Icon: CircleCheck,
    tone: 'success',
  },
  warn: {
    Icon: TriangleAlert,
    tone: 'warning',
  },
  warning: {
    Icon: TriangleAlert,
    tone: 'warning',
  },
} as const satisfies Record<
  string,
  {
    Icon: LucideIcon
    tone: string
  }
>

type CalloutProps = {
  children: ReactNode
  title?: ReactNode
  type?: keyof typeof CALLOUT
}

export function Callout({ type = 'info', title, children }: CalloutProps) {
  const { Icon, tone } = CALLOUT[type]
  return (
    <aside
      className="docs-callout"
      data-type={tone}
    >
      <Icon
        aria-hidden
        className="docs-callout__icon"
        size={16}
        strokeWidth={2}
      />
      <div className="docs-callout__body">
        {title ? <p className="docs-callout__title">{title}</p> : null}
        <div className="docs-callout__content">{children}</div>
      </div>
    </aside>
  )
}
