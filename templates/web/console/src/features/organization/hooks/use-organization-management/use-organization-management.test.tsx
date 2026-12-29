import { waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderHookWithProviders } from '@turystack/react-testing'

import { makeProfile } from '@/support/test/fixtures/profile'

import { useOrganizationManagement } from './use-organization-management'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { getProfile } from '@/~sdk/profile/get-profile'
import messages from '@/i18n/__BASE_LOCALE__/index'

const readProfile = vi.fn()

answerWith(getProfile, readProfile)

// turystack:if workspaces
function multi() {
  const profile = makeProfile()

  return {
    ...profile,
    organization: profile.organization
      ? {
          ...profile.organization,
          workspace_mode: 'multi' as const,
        }
      : null,
  }
}

// turystack:end
beforeEach(() => {
  readProfile.mockResolvedValue(makeProfile())
})

describe('useOrganizationManagement', () => {
  it('manages nothing while the profile is on its way', () => {
    readProfile.mockReturnValue(new Promise(() => undefined))

    const { result } = renderHookWithProviders(() =>
      useOrganizationManagement(),
    )

    expect(result.current).toBeUndefined()
  })

  // turystack:if workspaces
  it('manages the organization, under its name, where it works in one workspace', async () => {
  // turystack:else
  it('manages the organization, under its name', async () => {
  // turystack:end
    const { result } = renderHookWithProviders(() =>
      useOrganizationManagement(),
    )

    await waitFor(() => {
      expect(result.current?.label).toBe(makeProfile().organization?.name)
    })
    expect(result.current?.sections.map((section) => section.label)).toEqual([
      messages.iam.organization.title,
    ])
  })

  // turystack:if workspaces
  it('manages its workspaces too where it works in several', async () => {
    readProfile.mockResolvedValue(multi())

    const { result } = renderHookWithProviders(() =>
      useOrganizationManagement(),
    )

    await waitFor(() => {
      expect(result.current?.sections.map((section) => section.id)).toEqual([
        'organization',
        'workspaces',
      ])
    })
  })

  // turystack:end
  it('manages nothing for a session that acts for no organization', async () => {
    readProfile.mockResolvedValue({
      ...makeProfile(),
      organization: null,
    })

    const { result } = renderHookWithProviders(() =>
      useOrganizationManagement(),
    )

    await waitFor(() => {
      expect(readProfile).toHaveBeenCalled()
    })
    expect(result.current).toBeUndefined()
  })
})
