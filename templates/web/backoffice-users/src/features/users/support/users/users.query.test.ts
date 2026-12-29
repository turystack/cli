import { fromSearchParameters, toSearchParameters } from '@turystack/query-dsl'
import { describe, expect, it } from 'vitest'

import { userListQuery } from './users.query'

describe('userListQuery', () => {
  it('reads an address with no list search as the first page, newest person first', () => {
    const query = fromSearchParameters(userListQuery, {})

    expect(query.sort).toEqual([
      { direction: 'desc', field: 'created_at' },
    ])
    expect(query.pagination).toMatchObject({
      page: 1,
    })
  })

  it('writes back the page it read, so the address keeps where the person is', () => {
    const query = fromSearchParameters(userListQuery, {
      page: '2',
    })

    expect(
      fromSearchParameters(
        userListQuery,
        toSearchParameters(userListQuery, query),
      ),
    ).toEqual(query)
  })
})

