import type { ReactNode } from 'react'

import { SiteHeader } from '@/components/site-header'

/** A entrada, o board e o Design: fora do layout do Nextra, com o cabeçalho do site. */
export default function StandaloneLayout({
  children,
}: {
  children: ReactNode
}) {
  return (
    <div className="blueprint-site">
      <SiteHeader />
      {children}
    </div>
  )
}
