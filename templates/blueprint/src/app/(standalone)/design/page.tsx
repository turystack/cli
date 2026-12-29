import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { Design } from '@/components/design'
import {
  isDesignEnabled,
  listDesignApps,
  pickDesignApp,
  pickDesignSession,
} from '@/lib/design'
import { DESIGN_LINK } from '@/lib/docs-tabs'

export const metadata: Metadata = {
  description: DESIGN_LINK.description,
  title: 'Design',
}

export default async function DesignPage({
  searchParams,
}: {
  searchParams: Promise<{
    app?: string | string[]
    session?: string | string[]
  }>
}) {
  const designEnabled = isDesignEnabled()
  if (!designEnabled) {
    notFound()
  }

  const { app, session } = await searchParams
  const apps = listDesignApps()

  return (
    <main className="blueprint-screen docs-design">
      <Design
        apps={apps}
        selected={pickDesignApp(apps, app)?.name}
        session={pickDesignSession(session)}
      />
    </main>
  )
}
