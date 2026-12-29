import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'

// turystack:if workspaces
import { everyRoleQueryOptions, everyWorkspaceQueryOptions } from './every-row'
// turystack:else
import { everyRoleQueryOptions } from './every-row'
// turystack:end
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listRoles } from '@/~sdk/role/list-roles'
// turystack:if workspaces
import { listWorkspaces } from '@/~sdk/workspace/list-workspaces'
import {
  makeRole,
  makeWorkspace,
  pageOf,
} from '@/support/test/fixtures/organization'
// turystack:else
import { makeRole } from '@/support/test/fixtures/organization'
// turystack:end

const roles = vi.fn()

answerWith(listRoles, roles)

describe('everyRoleQueryOptions', () => {
  it('reads every role of the organization, page after page, for a picker', async () => {
    const first = makeRole()
    const second = makeRole()

    roles
      .mockResolvedValueOnce({
        data: [
          first,
        ],
        meta: {
          has_more: true,
          mode: 'cursor',
          next_cursor: 'cur_2',
        },
      })
      .mockResolvedValueOnce({
        data: [
          second,
        ],
        meta: {
          has_more: false,
          mode: 'cursor',
        },
      })

    await expect(
      new QueryClient().fetchQuery(everyRoleQueryOptions()),
    ).resolves.toEqual([
      first,
      second,
    ])
    expect(roles.mock.calls[0]?.[0]).not.toHaveProperty('kind')
  })
})

// turystack:if workspaces
describe('everyWorkspaceQueryOptions', () => {
  it('reads every workspace, with what can be done to each', async () => {
    const workspace = makeWorkspace()

    answerWith(listWorkspaces, () =>
      Promise.resolve(
        pageOf([
          workspace,
        ]),
      ),
    )

    await expect(
      new QueryClient().fetchQuery(everyWorkspaceQueryOptions()),
    ).resolves.toEqual([
      workspace,
    ])
  })
})
// turystack:end
