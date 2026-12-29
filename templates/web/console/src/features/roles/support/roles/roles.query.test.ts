import { fromSearchParameters, toSearchParameters } from '@turystack/query-dsl'
import { describe, expect, it } from 'vitest'

import { roleListQuery } from './roles.query'

describe('roleListQuery', () => {
  it('reads an address with no list search as the first page, oldest role first', () => {
    const query = fromSearchParameters(roleListQuery, {})

    expect(query.sort).toEqual([
      { direction: 'asc', field: 'created_at' },
    ])
    expect(query.pagination).toMatchObject({
      page: 1,
    })
  })

  it('writes back the page it read, so the address keeps where the person is', () => {
    const query = fromSearchParameters(roleListQuery, {
      page: '2',
    })

    expect(
      fromSearchParameters(
        roleListQuery,
        toSearchParameters(roleListQuery, query),
      ),
    ).toEqual(query)
  })
})

