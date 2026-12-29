import { fromSearchParameters, toSearchParameters } from '@turystack/query-dsl'
import { describe, expect, it } from 'vitest'

import { invitationListQuery } from './invitations.query'

describe('invitationListQuery', () => {
  it('reads an address with no list search as the first page, newest invitation first', () => {
    const query = fromSearchParameters(invitationListQuery, {})

    expect(query.sort).toEqual([
      { direction: 'desc', field: 'created_at' },
    ])
    expect(query.pagination).toMatchObject({
      page: 1,
    })
  })

  it('drops a status, since the list shows the pending invitations alone', () => {
    expect(
      toSearchParameters(
        invitationListQuery,
        fromSearchParameters(invitationListQuery, {
          status: 'accepted',
        }),
      ).has('status'),
    ).toBe(false)
  })

  it('writes back the page it read, so the address keeps where the person is', () => {
    const query = fromSearchParameters(invitationListQuery, {
      page: '2',
    })

    expect(
      fromSearchParameters(
        invitationListQuery,
        toSearchParameters(invitationListQuery, query),
      ),
    ).toEqual(query)
  })
})
