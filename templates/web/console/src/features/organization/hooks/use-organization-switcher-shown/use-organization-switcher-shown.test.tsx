import { waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderHookWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import { pageOf } from '@/support/test/fixtures/organization'
import { makeProfile } from '@/support/test/fixtures/profile'

import { useOrganizationSwitcherShown } from './use-organization-switcher-shown'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listOrganizations } from '@/~sdk/organization/list-organizations'
import { getProfile } from '@/~sdk/profile/get-profile'

const READ: PermissionId[] = [
  'console:organization.list',
]

const mine = vi.fn()
const readProfile = vi.fn()

answerWith(listOrganizations, mine)

answerWith(getProfile, readProfile)

function ownOrganization(organizationId: string) {
  return {
    current: false,
    name: organizationId,
    organization_id: organizationId,
    role: {
      key: 'owner',
      name: 'Owner',
      role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
    },
    slug: organizationId,
    // turystack:if workspaces
    workspace_mode: 'single' as const,
    // turystack:end
  }
}

beforeEach(() => {
  readProfile.mockResolvedValue(makeProfile())
})

describe('useOrganizationSwitcherShown', () => {
  it('shows no switcher while the profile is on its way', () => {
    readProfile.mockReturnValue(new Promise(() => undefined))
    mine.mockReturnValue(new Promise(() => undefined))

    const { result } = renderHookWithProviders(
      () => useOrganizationSwitcherShown(),
      {
        permissions: READ,
      },
    )

    expect(result.current).toBe(false)
  })

  // turystack:if workspaces
  it('shows no switcher for one organization in one workspace: the rail’s head names it', async () => {
  // turystack:else
  it('shows no switcher for one organization: the rail’s head names it', async () => {
  // turystack:end
    mine.mockResolvedValue(
      pageOf([
        ownOrganization('org_00UTbS6uO030GzsnP45TGzmy'),
      ]),
    )

    const { result } = renderHookWithProviders(
      () => useOrganizationSwitcherShown(),
      {
        permissions: READ,
      },
    )

    await waitFor(() => {
      expect(result.current).toBe(false)
    })
  })

  it('draws the card above the rail once there is another organization', async () => {
    mine.mockResolvedValue(
      pageOf([
        ownOrganization('org_00UTbS6uO030GzsnP45TGzmy'),
        ownOrganization('org_00UTbSCJ702uW0G0DigW4WMC'),
      ]),
    )

    const { result } = renderHookWithProviders(
      () => useOrganizationSwitcherShown(),
      {
        permissions: READ,
      },
    )

    await waitFor(() => {
      expect(result.current).toBe(true)
    })
  })
})
