import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it } from 'vitest'

import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import { PERMISSION, PERMISSIONS } from '@/entities/permission/index.js'
import { mockRole, Role, type RoleRelations } from '@/entities/role/index.js'

const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'

const OTHER_ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS2qG02dwHTRTFRxWLTM'

const ACTOR = {
  permissions: [
    PERMISSION.console.member.read,
    PERMISSION.console.role.read,
    PERMISSION.console.role.create,
    PERMISSION.console.role.update,
  ],
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
} satisfies Actor

function organizationRole() {
  return mockRole({
    description: 'Reads the members.',
    key: 'auditor',
    kind: 'organization',
    name: 'Auditor',
    organization_id: ORGANIZATION_ID,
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
    it('is an environment role when no organization owns it', () => {
      expect(mockRole().isEnvironment()).toBe(true)
      expect(organizationRole().isEnvironment()).toBe(false)
    })

    it('is a platform role only when its kind is platform', () => {
      expect(mockRole().isPlatform()).toBe(false)
      expect(
        mockRole({
          kind: 'platform',
        }).isPlatform(),
      ).toBe(true)
    })

    it('is the owner only as the shipped owner role', () => {
      expect(mockRole().isOwner()).toBe(true)
      expect(
        mockRole({
          key: 'admin',
        }).isOwner(),
      ).toBe(false)
      expect(
        mockRole({
          organization_id: ORGANIZATION_ID,
        }).isOwner(),
      ).toBe(false)
    })

    it('belongs to every organization when shipped, and to its own when written', () => {
      expect(mockRole().belongsTo(OTHER_ORGANIZATION_ID)).toBe(true)
      expect(organizationRole().belongsTo(ORGANIZATION_ID)).toBe(true)
      expect(organizationRole().belongsTo(OTHER_ORGANIZATION_ID)).toBe(false)
    })
  })

  describe('checkIfAvailableTo', () => {
    it('hands out a shipped role, or one the organization wrote', () => {
      expect(() => mockRole().checkIfAvailableTo(ORGANIZATION_ID)).not.toThrow()
      expect(() =>
        organizationRole().checkIfAvailableTo(ORGANIZATION_ID),
      ).not.toThrow()
    })

    it('refuses a role of another organization', () => {
      expect(() =>
        organizationRole().checkIfAvailableTo(OTHER_ORGANIZATION_ID),
      ).toThrow(iamExceptions.outOfScope)
    })

    it('refuses the platform role inside a customer organization', () => {
      expect(() =>
        mockRole({
          key: 'operator',
          kind: 'platform',
        }).checkIfAvailableTo(ORGANIZATION_ID),
      ).toThrow(iamExceptions.outOfScope)
    })

    it('hands the platform its own roles, and refuses it a customer’s', () => {
      expect(() =>
        mockRole({
          key: 'operator',
          kind: 'platform',
        }).checkIfAvailableTo(ORGANIZATION_ID, 'platform'),
      ).not.toThrow()
      expect(() => mockRole().checkIfAvailableTo(ORGANIZATION_ID, 'platform')).toThrow(
        iamExceptions.outOfScope,
      )
    })
  })

  describe('checkIfEditable', () => {
    it('edits only a role an organization wrote', () => {
      expect(() => organizationRole().checkIfEditable()).not.toThrow()
      expect(() => mockRole().checkIfEditable()).toThrow(
        iamExceptions.roleNotEditable,
      )
    })
  })

  describe('checkIfCanUpdate', () => {
    it('refuses a shipped role before asking about reach', () => {
      expect(() => mockRole().checkIfCanUpdate(false)).toThrow(
        iamExceptions.roleNotEditable,
      )
    })

    it('refuses a role granting what the actor lacks', () => {
      expect(() => organizationRole().checkIfCanUpdate(false)).toThrow(
        iamExceptions.roleAboveYours,
      )
    })

    it('updates a written role within reach', () => {
      expect(() => organizationRole().checkIfCanUpdate(true)).not.toThrow()
    })
  })

  describe('checkIfCanDelete', () => {
    it('refuses a role someone holds or is offered', () => {
      expect(() => organizationRole().checkIfCanDelete(true, true)).toThrow(
        iamExceptions.roleInUse,
      )
    })

    it('refuses a role out of reach before asking whether it is in use', () => {
      expect(() => organizationRole().checkIfCanDelete(true, false)).toThrow(
        iamExceptions.roleAboveYours,
      )
    })

    it('deletes a written role nobody holds, within reach', () => {
      expect(() =>
        organizationRole().checkIfCanDelete(false, true),
      ).not.toThrow()
    })
  })

  describe('can', () => {
    it('allows updating but not deleting a role in use', () => {
      expect(organizationRole().can(true, true)).toEqual({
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
        organizationRole().isInUse({
          invitations: [],
          memberships: [
            {},
          ],
        }),
      ).toBe(true)
    })

    it('is in use while a pending invitation offers it', () => {
      expect(
        organizationRole().isInUse({
          invitations: [
            {
              status: 'pending',
            },
          ],
          memberships: [],
        }),
      ).toBe(true)
    })

    it('is not in use when only closed invitations offered it', () => {
      expect(
        organizationRole().isInUse({
          invitations: [
            {
              status: 'accepted',
            },
            {
              status: 'revoked',
            },
          ],
          memberships: [],
        }),
      ).toBe(false)
    })

    it('never counts a shipped role as in use', () => {
      expect(
        mockRole().isInUse({
          invitations: [],
          memberships: [
            {},
          ],
        }),
      ).toBe(false)
    })
  })

  describe('describe', () => {
    it('shows the role with its keys sorted and its verdicts', () => {
      const role = organizationRole()

      expect(
        role.describe(
          {
            invitations: [],
            memberships: [],
            role_permissions: [
              ...grants(
                PERMISSION.console.role.read,
                PERMISSION.console.member.read,
              ),
              {
                permission: null,
              },
            ],
          },
          ACTOR,
        ),
      ).toEqual({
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
        organization: null,
        kind: 'organization',
        name: 'Auditor',
        permissions: [
          PERMISSION.console.member.read,
          PERMISSION.console.role.read,
        ],
        role_id: role.role_id,
      })
    })

    it('says a role granting a key the actor lacks is above them', () => {
      const described = organizationRole().describe(
        {
          invitations: [],
          memberships: [],
          role_permissions: grants(PERMISSION.console.organization.update),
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
          ...grants('console:member.read'),
          {
            permission: null,
          },
        ]),
      ).toEqual([
        'console:member.read',
      ])
    })
  })

  describe('isWithin and checkIfWithin', () => {
    it('is within the actor when every key is one they hold', () => {
      expect(
        Role.isWithin(
          [
            PERMISSION.console.member.read,
          ],
          ACTOR,
        ),
      ).toBe(true)
      expect(Role.isWithin([], ACTOR)).toBe(true)
      expect(() =>
        Role.checkIfWithin(
          [
            PERMISSION.console.role.create,
            PERMISSION.console.role.update,
          ],
          ACTOR,
        ),
      ).not.toThrow()
    })

    it('is above the actor when one key is not theirs', () => {
      const keys = [
        PERMISSION.console.member.read,
        PERMISSION.console.member.remove,
      ]

      expect(Role.isWithin(keys, ACTOR)).toBe(false)
      expect(() => Role.checkIfWithin(keys, ACTOR)).toThrow(
        iamExceptions.roleAboveYours,
      )
    })
  })

  describe('checkIfGrantable', () => {
    it('grants console keys', () => {
      expect(() =>
        Role.checkIfGrantable([
          PERMISSION.console.member.read,
// turystack:if workspaces
          PERMISSION.console.workspace.create,
// turystack:end
        ]),
      ).not.toThrow()
    })

    it('refuses a backoffice key outside the platform', () => {
      expect(() =>
        Role.checkIfGrantable([
          PERMISSION.console.member.read,
          PERMISSION.backoffice.user.read,
        ]),
      ).toThrow(iamExceptions.backofficeRoleOutsidePlatform)
    })

    it.each([
      'console:removed.long-ago',
      'console:app.access',
      'backoffice:app.access',
    ])('refuses %s, which the catalogue does not ship', (key) => {
      expect(() =>
        Role.checkIfGrantable([
          key,
        ]),
      ).toThrow(iamExceptions.permissionNotGrantable)
    })
  })

  describe('checkIfPlatformGrantable', () => {
    it('grants backoffice keys, or none', () => {
      expect(() =>
        Role.checkIfPlatformGrantable([
          PERMISSION.backoffice.organization.read,
          PERMISSION.backoffice.user.read,
        ]),
      ).not.toThrow()
      expect(() => Role.checkIfPlatformGrantable([])).not.toThrow()
    })

    it.each([
      [
        'a console key',
        PERMISSION.console.member.read,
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
        Role.checkIfPlatformGrantable([
          PERMISSION.backoffice.user.read,
          key,
        ]),
      ).toThrow(iamExceptions.permissionNotGrantable)
    })
  })

  describe('ownAccountKeys', () => {
    it('gives an organization role the profile and the sessions of every audience organizations serve, and the person’s own organizations', () => {
      const keys = Role.ownAccountKeys('organization')

      expect(keys).toEqual(
        expect.arrayContaining([
          PERMISSION.console.profile.read,
          PERMISSION.console.profile.update,
// turystack:if email_proof
          PERMISSION.console.profile.change_email,
          PERMISSION.console.profile.confirm_email_change,
// turystack:end
// turystack:if phone_proof
          PERMISSION.console.profile.change_phone,
          PERMISSION.console.profile.confirm_phone_change,
// turystack:end
// turystack:if sign_in_password
          PERMISSION.console.profile.change_password,
// turystack:end
          PERMISSION.console.profile.delete_account,
// turystack:if sign_in_social
          PERMISSION.console.profile.unlink_social_identity,
// turystack:end
          PERMISSION.console.session.revoke,
// turystack:if open_sign_up
          PERMISSION.console.organization.create,
// turystack:end
          PERMISSION.console.organization.list,
        ]),
      )
      expect(keys).not.toContain(PERMISSION.console.organization.read)
      expect(keys).not.toContain(PERMISSION.console.role.read)
      expect(keys.some((key) => key.startsWith('backoffice:'))).toBe(false)
      expect(Role.ownAccountKeys('environment')).toEqual(
        Role.ownAccountKeys('organization'),
      )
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
    it('opens the backoffice to a role of the platform, and the console to every other', () => {
      expect(Role.accessKeys('platform')).toEqual([
        'backoffice:app.access',
      ])
      expect(Role.accessKeys('environment')).toContain('console:app.access')
      expect(Role.accessKeys('organization')).toEqual(
        Role.accessKeys('environment'),
      )
      expect(Role.accessKeys('organization')).not.toContain(
        'backoffice:app.access',
      )
    })

    it('opens no app with a key the catalogue lists or a role stores', () => {
      const keys = [
        ...Role.accessKeys('platform'),
        ...Role.accessKeys('organization'),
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
          PERMISSION.console.member.read,
          PERMISSION.console.profile.read,
          PERMISSION.console.member.read,
        ]).sort(),
      ).toEqual(
        [
          PERMISSION.console.member.read,
          ...Role.ownAccountKeys('organization'),
        ].sort(),
      )
    })

    it('grants the profile pair to a role asked for nothing', () => {
      expect(Role.grantedKeys([]).sort()).toEqual(
        Role.ownAccountKeys('organization').sort(),
      )
    })
  })
})

describe('Role, run by the platform', () => {
  const OPERATOR = {
    permissions: [
      PERMISSION.backoffice.role.update,
      PERMISSION.backoffice.user.read,
    ],
    user_id: 'usr_00UTbTGAj02vptbQdLyYx7M9',
  } satisfies Actor

  it('knows a shipped role by its key and its missing owner, never a standard role of the platform’s own', () => {
    expect(mockRole().isShipped()).toBe(true)
    expect(
      mockRole({
        key: 'atendimento',
      }).isShipped(),
    ).toBe(false)
    expect(
      mockRole({
        organization_id: ORGANIZATION_ID,
      }).isShipped(),
    ).toBe(false)
  })

  it('lets the operator edit a customer’s role without its keys, and a team role only within theirs', () => {
    const customerRole = mockRole({
      key: 'financeiro',
      kind: 'organization',
      organization_id: ORGANIZATION_ID,
    })
    const teamRole = mockRole({
      key: 'suporte',
      kind: 'platform',
      organization_id: OTHER_ORGANIZATION_ID,
    })

    expect(
      customerRole.isWithinReachOf(
        [
          PERMISSION.console.member.read,
        ],
        OPERATOR,
        'platform',
      ),
    ).toBe(true)
    expect(
      teamRole.isWithinReachOf(
        [
          PERMISSION.backoffice.organization.suspend,
        ],
        OPERATOR,
        'platform',
      ),
    ).toBe(false)
    expect(() => mockRole().checkIfEditable('platform')).toThrow(
      iamExceptions.roleNotEditable,
    )
    expect(() =>
      mockRole({
        key: 'atendimento',
      }).checkIfEditable('platform'),
    ).not.toThrow()
    expect(() =>
      mockRole({
        key: 'atendimento',
      }).checkIfEditable(),
    ).toThrow(iamExceptions.roleNotEditable)
  })

  it('places each kind with its owner: the platform, no organization, or a customer', () => {
    expect(() =>
      Role.checkIfOwnableBy('platform', {
        kind: 'platform',
      }),
    ).not.toThrow()
    expect(() => Role.checkIfOwnableBy('environment', null)).not.toThrow()
    expect(() =>
      Role.checkIfOwnableBy('organization', {
        kind: 'customer',
      }),
    ).not.toThrow()

    for (const [kind, organization] of [
      [
        'organization',
        null,
      ],
      [
        'organization',
        {
          kind: 'platform',
        },
      ],
      [
        'environment',
        {
          kind: 'customer',
        },
      ],
    ] as const) {
      expect(() => Role.checkIfOwnableBy(kind, organization)).toThrow(
        iamExceptions.roleOrganizationRequired,
      )
    }
  })
})
