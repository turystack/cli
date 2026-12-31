import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it } from 'vitest'

import { trackEntity, UntrackedEntityError } from '@turystack/entity'
import { AccessForbiddenException } from '@turystack/nestjs-access'

import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  type MemberRelations,
  mockUserRole,
  UserRole,
} from '@/entities/user-role/index.js'

const LEAD = {
  permissions: [
    'backoffice:member.read',
    'backoffice:member.remove',
  ],
  user_id: 'usr_00UTbT92O02dwHTRTFRxWW80',
} satisfies Actor

type Held = NonNullable<MemberRelations['role']>

const SUPPORT_ROLE = {
  key: 'suporte',
  name: 'Suporte',
  role_permissions: [
    {
      permission: {
        key: 'backoffice:member.read',
      },
    },
  ],
  user_roles: [
    {},
  ],
} as unknown as Held

function operatorRole(holders: number): Held {
  return {
    ...SUPPORT_ROLE,
    key: 'operator',
    name: 'Operator',
    user_roles: Array.from(
      {
        length: holders,
      },
      () => ({}),
    ),
  } as unknown as Held
}

const PERSON = {
// turystack:if email_required
  email: 'ana@acme.test',
// turystack:else
  phone: '+5511998877665',
// turystack:end
  name: 'Ana Ribeiro',
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
} as NonNullable<MemberRelations['user']>

describe('UserRole', () => {
  describe('isWithinReach', () => {
    it('keeps a person’s own place within their reach', () => {
      const held = mockUserRole()

      expect(
        held.isWithinReach(SUPPORT_ROLE, {
          permissions: [],
          user_id: held.user_id,
        }),
      ).toBe(true)
    })

    it('reaches another member whose role grants nothing the actor lacks', () => {
      expect(mockUserRole().isWithinReach(SUPPORT_ROLE, LEAD)).toBe(true)
    })

    it('does not reach a member whose role grants a key the actor lacks', () => {
      const role = {
        ...SUPPORT_ROLE,
        role_permissions: [
          {
            permission: {
              key: 'backoffice:role.create',
            },
          },
        ],
      } as Held

      expect(mockUserRole().isWithinReach(role, LEAD)).toBe(false)
    })

    it('reaches a member whose role was not loaded', () => {
      expect(mockUserRole().isWithinReach(null, LEAD)).toBe(true)
    })
  })

  describe('isLastOperator', () => {
    it('is the last one only while nobody else holds the operator role', () => {
      expect(UserRole.isLastOperator(operatorRole(1))).toBe(true)
      expect(UserRole.isLastOperator(operatorRole(2))).toBe(false)
    })

    it('never is one on another role, or on none', () => {
      expect(UserRole.isLastOperator(SUPPORT_ROLE)).toBe(false)
      expect(UserRole.isLastOperator(null)).toBe(false)
    })
  })

  describe('checkIfCanRemove', () => {
    it('refuses to remove a member above the actor', () => {
      expect(() =>
        mockUserRole().checkIfCanRemove(operatorRole(1), false),
      ).toThrow(iamExceptions.roleAboveYours)
    })

    it('refuses to remove the last operator', () => {
      expect(() =>
        mockUserRole().checkIfCanRemove(operatorRole(1), true),
      ).toThrow(iamExceptions.lastOperator)
    })

    it('removes an operator within reach while another remains', () => {
      expect(() =>
        mockUserRole().checkIfCanRemove(operatorRole(2), true),
      ).not.toThrow()
    })
  })

  describe('checkIfCanChangeRole', () => {
    it('refuses to change the role of a member above the actor', () => {
      expect(() =>
        mockUserRole().checkIfCanChangeRole(SUPPORT_ROLE, false),
      ).toThrow(iamExceptions.roleAboveYours)
    })

    it('refuses to take the operator role from the last operator', () => {
      expect(() =>
        mockUserRole().checkIfCanChangeRole(operatorRole(1), true),
      ).toThrow(iamExceptions.lastOperator)
    })

    it('lets the last operator change to a role that keeps them operator', () => {
      expect(() =>
        mockUserRole().checkIfCanChangeRole(operatorRole(1), true, true),
      ).not.toThrow()
    })
  })

  describe('can', () => {
    it('says why the last operator can be neither removed nor demoted', () => {
      const refused = {
        allowed: false,
        reason: 'iam.last_operator',
      }

      expect(mockUserRole().can(operatorRole(1), true)).toEqual({
        change_role: refused,
        delete: refused,
      })
    })

    it('says a member above the actor is out of reach', () => {
      expect(mockUserRole().can(SUPPORT_ROLE, false).delete).toEqual({
        allowed: false,
        reason: 'iam.role_above_yours',
      })
    })
  })

  describe('describe', () => {
    it('shows the member with its role, person and verdicts', () => {
      const held = mockUserRole()
      const allowed = {
        allowed: true,
        reason: null,
      }

      expect(
        held.describe(
          {
            role: SUPPORT_ROLE,
            user: PERSON,
          },
          LEAD,
        ),
      ).toEqual({
        can: {
          change_role: allowed,
          delete: allowed,
        },
        created_at: held.created_at,
        role: {
          key: 'suporte',
          name: 'Suporte',
          role_id: held.role_id,
        },
        user: {
// turystack:if email_required
          email: 'ana@acme.test',
// turystack:else
          phone: '+5511998877665',
// turystack:end
          name: 'Ana Ribeiro',
          user_id: held.user_id,
        },
        user_role_id: held.user_role_id,
      })
    })

    it('falls back to empty names when the role and the person were not loaded', () => {
      const described = mockUserRole().describe(
        {
          role: null,
          user: null,
        },
        LEAD,
      )

      expect(described.role).toMatchObject({
        key: '',
        name: '',
      })
      expect(described.user).toMatchObject({
// turystack:if email_required
        email: '',
// turystack:else
        phone: '',
// turystack:end
        name: '',
      })
    })
  })

  describe('checkIfJoinable', () => {
    it('refuses the team to a person nobody invited', () => {
      expect(() => UserRole.checkIfJoinable('platform')).toThrow(
        AccessForbiddenException,
      )
    })

    it('lets anybody become a customer', () => {
      expect(() => UserRole.checkIfJoinable('customer')).not.toThrow()
      expect(() => UserRole.checkIfJoinable(null)).not.toThrow()
    })
  })
// turystack:if open_sign_up

  describe('checkIfSignUpOpen', () => {
    it('opens accounts through the customers’ application alone', () => {
      expect(() => UserRole.checkIfSignUpOpen('customer')).not.toThrow()
      expect(() => UserRole.checkIfSignUpOpen('platform')).toThrow(
        iamExceptions.signUpClosed,
      )
      expect(() => UserRole.checkIfSignUpOpen(null)).toThrow(
        iamExceptions.signUpClosed,
      )
    })
  })
// turystack:end
})

describe('UserRole edits', () => {
  const OTHER_ROLE_ID: PrefixedId<'rol'> = 'rol_00UTbRnXx02ycDK28bqmNXUn'

  it('changes the role held, reporting the role before and after', () => {
    const held = trackEntity(mockUserRole())
    const before = held.role_id

    held.changeRole(OTHER_ROLE_ID)

    expect(held.changes()).toEqual({
      role_id: {
        after: OTHER_ROLE_ID,
        before,
      },
    })
  })

  it('is not dirty when given the role it holds', () => {
    const held = trackEntity(mockUserRole())

    held.changeRole(held.role_id)

    expect(held.isDirty()).toBe(false)
  })

  it('cannot tell what changed on a row no repository loaded', () => {
    expect(() => mockUserRole().dirtyFields()).toThrow(UntrackedEntityError)
  })
})
