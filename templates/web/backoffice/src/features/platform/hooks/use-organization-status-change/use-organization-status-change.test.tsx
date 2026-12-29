import { describe, expect, it } from 'vitest'

import { renderHookWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import { makeOrganization } from '@/support/test/fixtures/platform'

import { useOrganizationStatusChange } from './use-organization-status-change'
import type { PlatformOrganization } from '@/~sdk/types/platform-organization'
import messages from '@/i18n/__BASE_LOCALE__/index'

const copy = messages.iam.organizations

function mount(
  organization: PlatformOrganization,
  permissions: PermissionId[] = [
    'backoffice:organization.reinstate',
    'backoffice:organization.suspend',
  ],
) {
  return renderHookWithProviders(
    () => useOrganizationStatusChange(organization),
    {
      permissions,
    },
  ).result.current
}

describe('useOrganizationStatusChange', () => {
  it('suspends an active organization, and reopens a suspended one', () => {
    const active = mount(makeOrganization())
    const suspended = mount(
      makeOrganization({
        status: 'suspended',
      }),
    )

    expect(active.label).toBe(copy.suspend)
    expect(active.reason).toBeUndefined()
    expect(suspended.label).toBe(copy.reinstate)
    expect(suspended.reason).toBeUndefined()
  })

  it('says why the API closed the change @denial-visible', () => {
    const organization = makeOrganization()
    const { reason } = mount({
      ...organization,
      can: {
        ...organization.can,
        suspend: {
          allowed: false,
          reason: 'iam.platform_always_active',
        },
      },
      kind: 'platform',
    })

    expect(reason).toBe(messages.iam.errors.platform_always_active)
  })

  it('asks each status for its own permission @denial-visible', () => {
    const suspended = makeOrganization({
      status: 'suspended',
    })

    expect(
      mount(makeOrganization(), [
        'backoffice:organization.reinstate',
      ]).reason,
    ).toBeDefined()
    expect(
      mount(suspended, [
        'backoffice:organization.suspend',
      ]).reason,
    ).toBeDefined()
    expect(
      mount(suspended, [
        'backoffice:organization.reinstate',
      ]).reason,
    ).toBeUndefined()
  })

  it('names the missing permission first', () => {
    const { reason } = mount(makeOrganization(), [])

    expect(reason).toBeDefined()
  })
})
