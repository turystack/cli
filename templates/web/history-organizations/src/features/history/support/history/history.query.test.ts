import { describe, expect, it } from 'vitest'

import { fromSearchParameters, toSearchParameters } from '@turystack/query-dsl'

import { historyListQuery } from './history.query'

describe('historyListQuery', () => {
  it('reads an address with no list search as the first page, newest action first', () => {
    expect(fromSearchParameters(historyListQuery, {}).sort).toEqual([
      {
        direction: 'desc',
        field: 'occurred_at',
      },
    ])
  })

  it('writes back the action and the period it read, relative as they were', () => {
    const query = {
      action: 'role_updated',
      occurred_at: '>=now-7d',
      page: '2',
    }

    expect(
      Object.fromEntries(
        toSearchParameters(
          historyListQuery,
          fromSearchParameters(historyListQuery, query),
        ),
      ),
    ).toEqual(query)
  })

  it('keeps the organization the list is narrowed to', () => {
    const query = {
      organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
    }

    expect(
      Object.fromEntries(
        toSearchParameters(
          historyListQuery,
          fromSearchParameters(historyListQuery, query),
        ),
      ),
    ).toEqual(query)
  })
})
