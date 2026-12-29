import type { Metadata } from 'next'

import { BrandSystem } from '@/components/brand-system'
import { BRAND_LINK } from '@/lib/docs-tabs'

export const metadata: Metadata = {
  description: BRAND_LINK.description,
  title: BRAND_LINK.title,
}

export default function BrandPage() {
  return (
    <main className="blueprint-screen">
      <BrandSystem />
    </main>
  )
}
