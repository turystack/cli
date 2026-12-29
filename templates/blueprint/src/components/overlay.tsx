'use client'

import { type ReactNode, useEffect, useEffectEvent, useRef } from 'react'
import { createPortal } from 'react-dom'

/**
 * Uma camada modal sobre a página: prende o foco, fecha no Esc e no clique
 * fora, e devolve o foco.
 */
export function Overlay({
  children,
  className,
  label,
  onClose,
}: {
  children: ReactNode
  className: string
  label: string
  onClose: () => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDivElement>(null)
  const close = useEffectEvent(onClose)

  useEffect(() => {
    const before = document.activeElement
    const behind = [
      ...document.body.children,
    ].filter(
      (element) => element !== root.current && !element.hasAttribute('inert'),
    )
    for (const element of behind) {
      element.setAttribute('inert', '')
    }
    dialog.current?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      const covered = root.current?.hasAttribute('inert')
      const inPage =
        event.target instanceof Node && document.body.contains(event.target)
      if (event.key === 'Escape' && !covered && inPage) {
        event.preventDefault()
        // Uma camada por vez: a de baixo só deixa de ser inerte depois.
        event.stopImmediatePropagation()
        close()
      }
    }
    document.addEventListener('keydown', onKeyDown)

    return () => {
      document.removeEventListener('keydown', onKeyDown)
      for (const element of behind) {
        element.removeAttribute('inert')
      }
      if (before instanceof HTMLElement) {
        before.focus()
      }
    }
  }, [])

  return createPortal(
    <div
      className={`docs-board ${className}`}
      ref={root}
    >
      <button
        aria-hidden
        className="docs-board__backdrop"
        onClick={onClose}
        tabIndex={-1}
        type="button"
      />
      <div
        aria-label={label}
        aria-modal="true"
        className={`${className}-dialog`}
        ref={dialog}
        role="dialog"
        tabIndex={-1}
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}
