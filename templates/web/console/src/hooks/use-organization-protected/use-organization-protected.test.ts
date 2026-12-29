// turystack:file-if workspaces
import { waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderHookWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import { makeProfile } from '@/support/test/fixtures/profile'

import { useOrganizationProtected } from './use-organization-protected'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { getProfile } from '@/~sdk/profile/get-profile'
import messages from '@/i18n/__BASE_LOCALE__/index'

const read = vi.fn()

answerWith(getProfile, read)

const copy = messages.iam.organization

function mount(permissions: PermissionId[]) {
  return renderHookWithProviders(
    () =>
      useOrganizationProtected([
        'console:role.update',
      ]),
    {
      permissions,
    },
  )
}

describe('useOrganizationProtected', () => {
  it('opens the action to a session of the whole organization', async () => {
    read.mockResolvedValue(makeProfile())

    const { result } = mount([
      'console:role.update',
    ])

    await waitFor(() => {
      expect(read).toHaveBeenCalled()
    })
    expect(result.current.reason).toBeUndefined()
  })

  it('closes it inside a workspace, and says where it is done @denial-visible', async () => {
    read.mockResolvedValue({
      ...makeProfile(),
      workspace_id: 'wrk_00UTbS6uO030GzsnP45TGzmy',
    })

    const { result } = mount([
      'console:role.update',
    ])

    await waitFor(() => {
      expect(result.current.reason).toBe(copy.wholeRequired)
    })
  })

  it('names the missing permission first', async () => {
    read.mockResolvedValue({
      ...makeProfile(),
      workspace_id: 'wrk_00UTbS6uO030GzsnP45TGzmy',
    })

    const { result } = mount([])

    await waitFor(() => {
      expect(read).toHaveBeenCalled()
    })
    expect(result.current.reason).toBeDefined()
    expect(result.current.reason).not.toBe(copy.wholeRequired)
  })
})
