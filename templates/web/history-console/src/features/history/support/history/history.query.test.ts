import { describe, expect, it } from 'vitest'

import { fromSearchParameters, toSearchParameters } from '@turystack/query-dsl'

import { readListSearch } from '__SCOPE__/web-ui'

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

  it('refuses an action of somebody’s own account, which no organization’s history holds', () => {
    expect(() =>
      readListSearch(historyListQuery, {
        action: 'session_created',
      }),
    ).toThrow()
  })
})
