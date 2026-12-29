import { renderHookWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'
import { describe, expect, it } from 'vitest'

import { usePageOffer } from '@/hooks/use-page-offer/use-page-offer.js'

const PAGES = {
  '/members': [
    '__ROLE_APP__:member.read',
    '__ROLE_APP__:member.invite',
  ],
} as const

function offerOf(permissions: PermissionId[]) {
  return renderHookWithProviders(() => usePageOffer(PAGES), {
    permissions,
  }).result.current
}

describe('usePageOffer', () => {
  it('offers a page, and what is under it, to who holds any one of its permissions', () => {
    const offersPage = offerOf([
      '__ROLE_APP__:member.invite',
    ])

    expect(offersPage('/members')).toBe(true)
    expect(offersPage('/members/$memberId')).toBe(true)
  })

  it('offers it to nobody else, and a page out of the list to everyone', () => {
    const offersPage = offerOf([])

    expect(offersPage('/members')).toBe(false)
    expect(offersPage('/')).toBe(true)
  })
})
