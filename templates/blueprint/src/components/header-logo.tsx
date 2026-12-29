'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { Brand } from '@/components/brand'

/**
 * A marca (logo, nome do projeto e "Blueprint"), levando à entrada. Some na
 * própria entrada, que já mostra o logo e o nome do projeto.
 */
export function HeaderLogo() {
  const pathname = usePathname()

  if (pathname === '/') {
    return null
  }

  return (
    <Link
      aria-label="Início"
      className="blueprint-site__home"
      href="/"
    >
      <Brand />
    </Link>
  )
}
