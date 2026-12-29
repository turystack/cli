import { waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiFailure, renderHookWithProviders } from '@turystack/react-testing'

import { makeRole } from '@/support/test/fixtures/team'

import { usePermissionCatalogue } from './use-permission-catalogue'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listPermissions } from '@/~sdk/permission/list-permissions'

const read = vi.fn()

answerWith(listPermissions, read)

const ROLE = makeRole({
  permissions: [
    'backoffice:member.read',
    'backoffice:profile.read',
  ],
})

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('usePermissionCatalogue', () => {
  it('counts only what someone chose, and nothing before knowing what every role gives', async () => {
    read.mockResolvedValue({
      data: [
        {
          audience: 'backoffice',
          description: 'Read your own profile.',
          group: 'profile',
          is_always_granted: true,
          key: 'backoffice:profile.read',
          title: 'View profile',
        },
      ],
    })

    const { result } = renderHookWithProviders(() => usePermissionCatalogue())

    expect(result.current.chosenCountOf(ROLE)).toBeUndefined()
    await waitFor(() => expect(result.current.chosenCountOf(ROLE)).toBe(1))
  })

  it('gives no number when the read is refused', async () => {
    read.mockRejectedValue(apiFailure(403, 'access.forbidden', 'Forbidden'))

    const { result } = renderHookWithProviders(() => usePermissionCatalogue())

    await waitFor(() => expect(result.current.catalogue.status).toBe('denied'))
    expect(read).toHaveBeenCalled()
    expect(result.current.chosenCountOf(ROLE)).toBeUndefined()
  })
})
