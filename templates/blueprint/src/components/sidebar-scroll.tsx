'use client'

import { useEffect } from 'react'

const SCROLLER = '.nextra-sidebar .nextra-scrollbar'

/** O item da página no meio da sidebar, a posição em que o Nextra abre o menu. */
export function centerActiveItem(): void {
  const scroller = document.querySelector<HTMLElement>(SCROLLER)
  const active = scroller?.querySelector('li.active')
  if (!(scroller && active)) {
    return
  }
  const view = scroller.getBoundingClientRect()
  const item = active.getBoundingClientRect()
  scroller.scrollTop +=
    item.top + item.height / 2 - (view.top + view.height / 2)
}

/**
 * O Nextra 4 desenha a sidebar dentro de cada página, então ela remonta a
 * cada navegação e só volta à posição num efeito, depois da pintura: o
 * primeiro quadro sai no topo e o seguinte pula para o lugar. Pior, sem
 * nenhuma rolagem do usuário ele recentraliza o item ativo a cada página.
 *
 * Aqui a posição é guardada e reposta no nó novo antes da pintura (o
 * MutationObserver roda antes do quadro), e um `scrollend` sintético entrega
 * a mesma posição ao Nextra, para o efeito dele não mexer de novo.
 */
export function SidebarScroll() {
  useEffect(() => {
    let saved: number | null = null
    let current: HTMLElement | null = null

    const remember = () => {
      if (current) {
        saved = current.scrollTop
      }
    }

    const attach = () => {
      const scroller = document.querySelector<HTMLElement>(SCROLLER)
      if (!scroller || scroller === current) {
        return
      }
      current?.removeEventListener('scroll', remember)
      current = scroller
      if (saved === null) {
        saved = scroller.scrollTop
      } else {
        scroller.scrollTop = saved
        scroller.dispatchEvent(new Event('scrollend'))
      }
      scroller.addEventListener('scroll', remember, {
        passive: true,
      })
    }

    const observer = new MutationObserver(attach)
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    })
    attach()

    return () => {
      observer.disconnect()
      current?.removeEventListener('scroll', remember)
    }
  }, [])

  return null
}
