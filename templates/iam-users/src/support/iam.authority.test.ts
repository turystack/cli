import { describe, expect, it } from 'vitest'

import { actorOf } from '@/support/iam.authority.js'

describe('actorOf', () => {
  it('keeps the keys the catalogue ships, and drops the rest', () => {
    expect(
      actorOf({
        organization_id: null,
        permission_ids: [
          'backoffice:member.read',
          'backoffice:removed.long-ago',
        ],
        user_id: 'usr_ana000000000000000000000',
      }),
    ).toEqual({
      permissions: [
        'backoffice:member.read',
      ],
      user_id: 'usr_ana000000000000000000000',
    })
  })

  it('holds nothing for a person with no role', () => {
    expect(
      actorOf({
        organization_id: null,
        user_id: 'usr_ana000000000000000000000',
      }),
    ).toEqual({
      permissions: [],
      user_id: 'usr_ana000000000000000000000',
    })
  })
})
