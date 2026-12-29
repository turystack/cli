import { fromSearchParameters, toSearchParameters } from '@turystack/query-dsl'
import { describe, expect, it } from 'vitest'

import { memberListQuery } from './members.query'

describe('memberListQuery', () => {
  it('reads an address with no list search as the first page, oldest member first', () => {
    const query = fromSearchParameters(memberListQuery, {})

    expect(query.sort).toEqual([
      { direction: 'asc', field: 'created_at' },
    ])
    expect(query.pagination).toMatchObject({
      page: 1,
    })
  })

  it('writes back the page it read, so the address keeps where the person is', () => {
    const query = fromSearchParameters(memberListQuery, {
      page: '2',
    })

    expect(
      fromSearchParameters(
        memberListQuery,
        toSearchParameters(memberListQuery, query),
      ),
    ).toEqual(query)
  })
})

