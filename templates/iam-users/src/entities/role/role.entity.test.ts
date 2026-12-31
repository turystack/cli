import { describe, expect, it } from 'vitest'

import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import { PERMISSION, PERMISSIONS } from '@/entities/permission/index.js'
import { mockRole, Role, type RoleRelations } from '@/entities/role/index.js'

const ACTOR = {
  permissions: [
    PERMISSION.backoffice.member.read,
    PERMISSION.backoffice.role.read,
    PERMISSION.backoffice.role.create,
    PERMISSION.backoffice.role.update,
  ],
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
} satisfies Actor

function writtenRole() {
  return mockRole({
    description: 'Reads the members.',
    key: 'auditor',
    name: 'Auditor',
  })
}

function grants(...keys: string[]): RoleRelations['role_permissions'] {
  return keys.map((key) => ({
    permission: {
      key,
    },
  }))
}

describe('Role', () => {
  describe('readers', () => {
    it('is of the team only when its audience is the platform', () => {
      expect(mockRole().isPlatform()).toBe(true)
      expect(
        mockRole({
          audience: 'customer',
          key: 'customer',
        }).isPlatform(),
      ).toBe(false)
    })

    it('is shipped only by a key the product ships', () => {
      expect(mockRole().isShipped()).toBe(true)
      expect(writtenRole().isShipped()).toBe(false)
    })
  })

  describe('checkIfAssignable', () => {
    it('hands out a role of the team, shipped or written', () => {
      expect(() => mockRole().checkIfAssignable()).not.toThrow()
      expect(() => writtenRole().checkIfAssignable()).not.toThrow()
    })

    it('never hands out the role of the customers', () => {
      expect(() =>
        mockRole({
          audience: 'customer',
          key: 'customer',
        }).checkIfAssignable(),
      ).toThrow(iamExceptions.outOfScope)
    })
  })

  describe('checkIfCanUpdate', () => {
    it('refuses a shipped role before asking about reach', () => {
      expect(() => mockRole().checkIfCanUpdate(false)).toThrow(
        iamExceptions.roleNotEditable,
      )
    })

    it('refuses a role granting what the actor lacks', () => {
      expect(() => writtenRole().checkIfCanUpdate(false)).toThrow(
        iamExceptions.roleAboveYours,
      )
    })

    it('updates a written role within reach', () => {
      expect(() => writtenRole().checkIfCanUpdate(true)).not.toThrow()
    })
  })

  describe('checkIfCanDelete', () => {
    it('refuses a role someone holds or is offered', () => {
      expect(() => writtenRole().checkIfCanDelete(true, true)).toThrow(
        iamExceptions.roleInUse,
      )
    })

    it('refuses a role out of reach before asking whether it is in use', () => {
      expect(() => writtenRole().checkIfCanDelete(true, false)).toThrow(
        iamExceptions.roleAboveYours,
      )
    })

    it('deletes a written role nobody holds, within reach', () => {
      expect(() =>
        writtenRole().checkIfCanDelete(false, true),
      ).not.toThrow()
    })
  })

  describe('can', () => {
    it('allows updating but not deleting a role in use', () => {
      expect(writtenRole().can(true, true)).toEqual({
        delete: {
          allowed: false,
          reason: 'iam.role_in_use',
        },
        update: {
          allowed: true,
          reason: null,
        },
      })
    })

    it('says a shipped role is not editable', () => {
      expect(mockRole().can(false, true)).toEqual({
        delete: {
          allowed: false,
          reason: 'iam.role_not_editable',
        },
        update: {
          allowed: false,
          reason: 'iam.role_not_editable',
        },
      })
    })
  })

  describe('isInUse', () => {
    it('is in use while a member holds it', () => {
      expect(
        writtenRole().isInUse({
          invitations: [],
          user_roles: [
            {
              user_role_id: 'uro_00UTbSdqC02wF1qAH06PRpRo',
            },
          ],
        }),
      ).toBe(true)
    })

    it('is in use while a pending invitation offers it', () => {
      expect(
        writtenRole().isInUse({
          invitations: [
            {
              status: 'pending',
            },
          ],
          user_roles: [],
        }),
      ).toBe(true)
    })

    it('is not in use when only closed invitations offered it', () => {
      expect(
        writtenRole().isInUse({
          invitations: [
            {
              status: 'accepted',
            },
            {
              status: 'revoked',
            },
          ],
          user_roles: [],
        }),
      ).toBe(false)
    })

    it('never counts a shipped role as in use', () => {
      expect(
        mockRole().isInUse({
          invitations: [],
          user_roles: [
            {
              user_role_id: 'uro_00UTbSdqC02wF1qAH06PRpRo',
            },
          ],
        }),
      ).toBe(false)
    })
  })

  describe('describe', () => {
    it('shows the role with its keys sorted and its verdicts', () => {
      const role = writtenRole()

      expect(
        role.describe(
          {
            invitations: [],
            user_roles: [],
            role_permissions: [
              ...grants(
                PERMISSION.backoffice.role.read,
                PERMISSION.backoffice.member.read,
              ),
              {
                permission: null,
              },
            ],
          },
          ACTOR,
        ),
      ).toEqual({
        audience: 'platform',
        can: {
          delete: {
            allowed: true,
            reason: null,
          },
          update: {
            allowed: true,
            reason: null,
          },
        },
        description: 'Reads the members.',
        key: 'auditor',
        name: 'Auditor',
        permissions: [
          PERMISSION.backoffice.member.read,
          PERMISSION.backoffice.role.read,
        ],
        role_id: role.role_id,
      })
    })

    it('says a role granting a key the actor lacks is above them', () => {
      const described = writtenRole().describe(
        {
          invitations: [],
          user_roles: [],
          role_permissions: grants(PERMISSION.backoffice.user.read),
        },
        ACTOR,
      )

      expect(described.can.update).toEqual({
        allowed: false,
        reason: 'iam.role_above_yours',
      })
    })
  })

  describe('keysOf', () => {
    it('reads the key of each grant whose permission still exists', () => {
      expect(
        Role.keysOf([
          ...grants('backoffice:member.read'),
          {
            permission: null,
          },
        ]),
      ).toEqual([
        'backoffice:member.read',
      ])
    })
  })

  describe('isWithin and checkIfWithin', () => {
    it('is within the actor when every key is one they hold', () => {
      expect(
        Role.isWithin(
          [
            PERMISSION.backoffice.member.read,
          ],
          ACTOR,
        ),
      ).toBe(true)
      expect(Role.isWithin([], ACTOR)).toBe(true)
      expect(() =>
        Role.checkIfWithin(
          [
            PERMISSION.backoffice.role.create,
            PERMISSION.backoffice.role.update,
          ],
          ACTOR,
        ),
      ).not.toThrow()
    })

    it('is above the actor when one key is not theirs', () => {
      const keys = [
        PERMISSION.backoffice.member.read,
        PERMISSION.backoffice.member.remove,
      ]

      expect(Role.isWithin(keys, ACTOR)).toBe(false)
      expect(() => Role.checkIfWithin(keys, ACTOR)).toThrow(
        iamExceptions.roleAboveYours,
      )
    })
  })

  describe('checkIfGrantable', () => {
    it('grants backoffice keys, or none', () => {
      expect(() =>
        Role.checkIfGrantable([
          PERMISSION.backoffice.member.read,
          PERMISSION.backoffice.user.read,
        ]),
      ).not.toThrow()
      expect(() => Role.checkIfGrantable([])).not.toThrow()
    })

    it.each([
      [
        'a customer’s key',
        PERMISSION.customer.profile.read,
      ],
      [
        'a key the catalogue does not ship',
        'backoffice:removed.long-ago',
      ],
      [
        'the key that opens the app',
        'backoffice:app.access',
      ],
    ])('refuses %s', (_case, key) => {
      expect(() =>
        Role.checkIfGrantable([
          PERMISSION.backoffice.user.read,
          key,
        ]),
      ).toThrow(iamExceptions.permissionNotGrantable)
    })
  })

  describe('ownAccountKeys', () => {
    it('gives the customers’ role the profile and the sessions of the product', () => {
      const keys = Role.ownAccountKeys('customer')

      expect(keys).toEqual(
        expect.arrayContaining([
          PERMISSION.customer.profile.read,
          PERMISSION.customer.profile.update,
          PERMISSION.customer.session.revoke,
        ]),
      )
      expect(keys.some((key) => key.startsWith('backoffice:'))).toBe(false)
    })

    it('gives a platform role the profile and the sessions of the backoffice only', () => {
      expect(Role.ownAccountKeys('platform').sort()).toEqual(
        [
// turystack:if email_proof
          PERMISSION.backoffice.profile.change_email,
          PERMISSION.backoffice.profile.confirm_email_change,
// turystack:end
// turystack:if sign_in_password
          PERMISSION.backoffice.profile.change_password,
// turystack:end
          PERMISSION.backoffice.profile.delete_account,
// turystack:if sign_in_social
          PERMISSION.backoffice.profile.unlink_social_identity,
// turystack:end
// turystack:if phone_proof
          PERMISSION.backoffice.profile.change_phone,
          PERMISSION.backoffice.profile.confirm_phone_change,
// turystack:end
// turystack:if notice_in_app
          PERMISSION.backoffice.notification.read,
          PERMISSION.backoffice.notification.mark_read,
          PERMISSION.backoffice.notification.mark_unread,
          PERMISSION.backoffice.notification.mark_all_read,
// turystack:end
// turystack:if notice_preference
          PERMISSION.backoffice.notification_preference.read,
          PERMISSION.backoffice.notification_preference.update,
// turystack:end
          PERMISSION.backoffice.profile.read,
          PERMISSION.backoffice.profile.update,
// turystack:if email_verification
          PERMISSION.backoffice.profile.verify_email,
          PERMISSION.backoffice.profile.confirm_email,
// turystack:end
          PERMISSION.backoffice.session.read,
          PERMISSION.backoffice.session.revoke,
          PERMISSION.backoffice.session.revoke_others,
        ].sort(),
      )
    })
  })

  describe('accessKeys', () => {
    it('opens the backoffice to a role of the team, and the product to a customer’s', () => {
      expect(Role.accessKeys('platform')).toEqual([
        'backoffice:app.access',
      ])
      expect(Role.accessKeys('customer')).toContain('customer:app.access')
      expect(Role.accessKeys('customer')).not.toContain('backoffice:app.access')
    })

    it('opens no app with a key the catalogue lists or a role stores', () => {
      const keys = [
        ...Role.accessKeys('platform'),
        ...Role.accessKeys('customer'),
      ]
      const listed = PERMISSIONS.map((permission): string => permission.key)

      expect(keys.filter((key) => listed.includes(key))).toEqual([])
      expect(Role.grantedKeys([]).some((key) => keys.includes(key))).toBe(false)
    })
  })

  describe('grantedKeys', () => {
    it('adds the profile pair to the keys asked, once each', () => {
      expect(
        Role.grantedKeys([
          PERMISSION.backoffice.member.read,
          PERMISSION.backoffice.profile.read,
          PERMISSION.backoffice.member.read,
        ]).sort(),
      ).toEqual(
        [
          PERMISSION.backoffice.member.read,
          ...Role.ownAccountKeys('platform'),
        ].sort(),
      )
    })

    it('grants the profile pair to a role asked for nothing', () => {
      expect(Role.grantedKeys([]).sort()).toEqual(
        Role.ownAccountKeys('platform').sort(),
      )
    })
  })
})

describe('Role.keyOf', () => {
  it('names a role by its name, without accents, spaces or signs', () => {
    expect(Role.keyOf('Atenção ao Cliente!')).toBe('atencao-ao-cliente')
  })

  it('is never longer than a key may be, nor ends in a dash', () => {
    expect(Role.keyOf(`${'a'.repeat(39)} bcd`)).toBe('a'.repeat(39))
  })

  it('falls back to a name of its own when nothing is left', () => {
    expect(Role.keyOf('!!!')).toBe('role')
  })
})
