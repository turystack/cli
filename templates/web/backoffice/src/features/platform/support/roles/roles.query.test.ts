import { fromSearchParameters } from '@turystack/query-dsl'
import { describe, expect, it } from 'vitest'

import { roleListQuery } from './roles.query'

describe('roleListQuery', () => {
  it('reads an address with no list search as the first page, oldest role first', () => {
    const query = fromSearchParameters(roleListQuery, {})

    expect(query.sort).toEqual([
      {
        direction: 'asc',
        field: 'created_at',
      },
    ])
  })

  it('refuses a column the API does not sort roles by', () => {
    expect(() =>
      fromSearchParameters(roleListQuery, {
        sort: 'permissions',
      }),
    ).toThrow()
  })
})
