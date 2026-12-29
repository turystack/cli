import { fromSearchParameters, toSearchParameters } from '@turystack/query-dsl'
import { describe, expect, it } from 'vitest'

import {
// turystack:if company_invite_only
  organizationInvitationListQuery,
// turystack:end
  organizationListQuery,
  organizationMemberListQuery,
} from './organizations.query'

describe('organizationListQuery', () => {
  it('reads an address with no list search as the first page, newest organization first', () => {
    const query = fromSearchParameters(organizationListQuery, {})

    expect(query.sort).toEqual([
      { direction: 'desc', field: 'created_at' },
    ])
  })

  it('writes back the page and the kind it read, so the address keeps the list on screen', () => {
    const query = fromSearchParameters(organizationListQuery, {
      kind: 'customer',
      page: '2',
    })

    expect(
      fromSearchParameters(
        organizationListQuery,
        toSearchParameters(organizationListQuery, query),
      ),
    ).toEqual(query)
  })
})

// turystack:if company_invite_only
describe('organizationInvitationListQuery', () => {
  it('reads an address with no list search as the first page, newest invitation first', () => {
    const query = fromSearchParameters(organizationInvitationListQuery, {})

    expect(query.sort).toEqual([
      { direction: 'desc', field: 'created_at' },
    ])
  })
})

// turystack:end
describe('organizationMemberListQuery', () => {
  it('reads an address with no list search as the first page, oldest member first', () => {
    const query = fromSearchParameters(organizationMemberListQuery, {})

    expect(query.sort).toEqual([
      { direction: 'asc', field: 'created_at' },
    ])
  })
})

