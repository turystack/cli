import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'

import { everyTeamRoleQueryOptions } from './every-row'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listRoles } from '@/~sdk/role/list-roles'
import { makeRole } from '@/support/test/fixtures/team'

const roles = vi.fn()

answerWith(listRoles, roles)

describe('everyTeamRoleQueryOptions', () => {
  it('reads the roles of the platform’s team alone, page after page', async () => {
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
      new QueryClient().fetchQuery(everyTeamRoleQueryOptions()),
    ).resolves.toEqual([
      first,
      second,
    ])
    expect(roles.mock.calls[0]?.[0]).toMatchObject({
      // turystack:if company
      kind: 'platform',
      // turystack:else
      audience: 'platform',
      // turystack:end
    })
  })
})
