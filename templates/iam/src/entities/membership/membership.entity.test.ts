// turystack:file-if workspaces
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it } from 'vitest'

import { trackEntity, UntrackedEntityError } from '@turystack/entity'
import { AccessForbiddenException } from '@turystack/nestjs-access'

import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  type MemberRelations,
  Membership,
  mockMembership,
} from '@/entities/membership/index.js'
import type { OrganizationKind } from '@/entities/organization/index.js'

const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'

const OTHER_ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS2qG02dwHTRTFRxWLTM'

const WORKSPACE_ID: PrefixedId<'wks'> = 'wks_00UTbSSHa02u9JdR1lZSjsKO'

const OWNER_ROLE = {
  key: 'owner',
  organization_id: null,
}

const ADMIN = {
  permissions: [
    'console:member.read',
    'console:member.remove',
  ],
  user_id: 'usr_00UTbT92O02dwHTRTFRxWW80',
} satisfies Actor

const MEMBER_ROLE = {
  key: 'member',
  name: 'Member',
  organization_id: null,
  role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
  role_permissions: [
    {
      permission: {
        key: 'console:member.read',
      },
    },
  ],
} satisfies NonNullable<MemberRelations['role']>

function relations(overrides: Partial<MemberRelations> = {}): MemberRelations {
  return {
    organization: {
      memberships: [
        {
          role: OWNER_ROLE,
          status: 'active',
          workspace_id: null,
        },
      ],
    },
    role: MEMBER_ROLE,
    user: {
// turystack:if email_required
      email: 'ana@acme.test',
// turystack:else
      phone: '+5511998877665',
// turystack:end
      name: 'Ana Ribeiro',
      user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
    },
    workspace: null,
    ...overrides,
  }
}

function scoped(
  overrides: Parameters<typeof mockMembership>[0],
  organization: {
    kind: OrganizationKind
    status: string
  } | null,
) {
  return Object.assign(mockMembership(overrides), {
    organization,
  })
}

describe('Membership', () => {
  describe('readers', () => {
    it('is active only while its status says so', () => {
      expect(mockMembership().isActive()).toBe(true)
      expect(
        mockMembership({
          status: 'suspended',
        }).isActive(),
      ).toBe(false)
    })

    it('covers the whole organization only when it names no workspace', () => {
      expect(mockMembership().coversWholeOrganization()).toBe(true)
      expect(
        mockMembership({
          workspace_id: WORKSPACE_ID,
        }).coversWholeOrganization(),
      ).toBe(false)
    })
  })

  describe('guards', () => {
    it('refuses a suspended membership and lets an active one through', () => {
      expect(() => mockMembership().checkIfActive()).not.toThrow()
      expect(() =>
        mockMembership({
          status: 'suspended',
        }).checkIfActive(),
      ).toThrow(iamExceptions.membershipSuspended)
    })
  })

  describe('isWithinReach', () => {
    it('keeps a person’s own membership within their reach', () => {
      const membership = mockMembership()

      expect(
        membership.isWithinReach(relations().role, {
          permissions: [],
          user_id: membership.user_id,
        }),
      ).toBe(true)
    })

    it('reaches another member whose role grants nothing the actor lacks', () => {
      expect(mockMembership().isWithinReach(relations().role, ADMIN)).toBe(true)
    })

    it('does not reach a member whose role grants a key the actor lacks', () => {
      const role = relations({
        role: {
          ...MEMBER_ROLE,
          role_permissions: [
            {
              permission: {
                key: 'console:role.create',
              },
            },
          ],
        },
      }).role

      expect(mockMembership().isWithinReach(role, ADMIN)).toBe(false)
    })

    it('reaches a member whose role was not loaded', () => {
      expect(mockMembership().isWithinReach(null, ADMIN)).toBe(true)
    })
  })

  describe('isLastOwner', () => {
    it('is the last owner when it is the only active organization-wide owner', () => {
      expect(
        mockMembership().isLastOwner({
          holds_operator: false,
          holds_owner: true,
          owners: 1,
        }),
      ).toBe(true)
    })

    it('is not the last owner while another owner remains', () => {
      expect(
        mockMembership().isLastOwner({
          holds_operator: false,
          holds_owner: true,
          owners: 2,
        }),
      ).toBe(false)
    })

    it('is not the last owner without the owner role, inside a workspace, or suspended', () => {
      const ownership = {
        holds_operator: false,
        holds_owner: true,
        owners: 1,
      }

      expect(
        mockMembership().isLastOwner({
          ...ownership,
          holds_owner: false,
        }),
      ).toBe(false)
      expect(
        mockMembership({
          workspace_id: WORKSPACE_ID,
        }).isLastOwner(ownership),
      ).toBe(false)
      expect(
        mockMembership({
          status: 'suspended',
        }).isLastOwner(ownership),
      ).toBe(false)
    })
  })

  describe('checkIfNotLastOwner', () => {
    it('names who is missing: the last owner, or the last operator of the platform', () => {
      expect(() =>
        mockMembership().checkIfNotLastOwner({
          holds_operator: false,
          holds_owner: true,
          owners: 1,
        }),
      ).toThrow(iamExceptions.lastOwner)
      expect(() =>
        mockMembership().checkIfNotLastOwner({
          holds_operator: true,
          holds_owner: false,
          owners: 1,
        }),
      ).toThrow(iamExceptions.lastOperator)
      expect(() =>
        mockMembership().checkIfNotLastOwner({
          holds_operator: true,
          holds_owner: false,
          owners: 2,
        }),
      ).not.toThrow()
    })
  })

  describe('checkIfCanRemove', () => {
    const lastOwner = {
      holds_operator: false,
      holds_owner: true,
      owners: 1,
    }

    it('refuses to remove a member above the actor', () => {
      expect(() => mockMembership().checkIfCanRemove(lastOwner, false)).toThrow(
        iamExceptions.roleAboveYours,
      )
    })

    it('refuses to remove the last owner', () => {
      expect(() => mockMembership().checkIfCanRemove(lastOwner, true)).toThrow(
        iamExceptions.lastOwner,
      )
    })

    it('removes a member within reach while another owner remains', () => {
      expect(() =>
        mockMembership().checkIfCanRemove(
          {
            holds_operator: false,
            holds_owner: true,
            owners: 2,
          },
          true,
        ),
      ).not.toThrow()
    })
  })

  describe('checkIfCanChangeRole', () => {
    const lastOwner = {
      holds_operator: false,
      holds_owner: true,
      owners: 1,
    }

    it('refuses to change the role of a member above the actor', () => {
      expect(() =>
        mockMembership().checkIfCanChangeRole(lastOwner, false),
      ).toThrow(iamExceptions.roleAboveYours)
    })

    it('refuses to take the owner role from the last owner', () => {
      expect(() =>
        mockMembership().checkIfCanChangeRole(lastOwner, true),
      ).toThrow(iamExceptions.lastOwner)
    })

    it('lets the last owner change to a role that keeps them owner', () => {
      expect(() =>
        mockMembership().checkIfCanChangeRole(lastOwner, true, true),
      ).not.toThrow()
    })
  })

  describe('can', () => {
    it('allows both actions on a member within reach who is not the last owner', () => {
      expect(
        mockMembership().can(
          {
            holds_operator: false,
            holds_owner: false,
            owners: 1,
          },
          true,
        ),
      ).toEqual({
        change_role: {
          allowed: true,
          reason: null,
        },
        delete: {
          allowed: true,
          reason: null,
        },
      })
    })

    it('says why the last owner can be neither removed nor demoted', () => {
      expect(
        mockMembership().can(
          {
            holds_operator: false,
            holds_owner: true,
            owners: 1,
          },
          true,
        ),
      ).toEqual({
        change_role: {
          allowed: false,
          reason: 'iam.last_owner',
        },
        delete: {
          allowed: false,
          reason: 'iam.last_owner',
        },
      })
    })

    it('says a member above the actor is out of reach', () => {
      expect(
        mockMembership().can(
          {
            holds_operator: false,
            holds_owner: false,
            owners: 1,
          },
          false,
        ).delete,
      ).toEqual({
        allowed: false,
        reason: 'iam.role_above_yours',
      })
    })
  })

  describe('ownershipOf', () => {
    it('reads whether this membership holds the owner role and how many owners there are', () => {
      expect(
        mockMembership().ownershipOf({
          organization: relations().organization,
          role: {
            ...MEMBER_ROLE,
            key: 'owner',
          },
        }),
      ).toEqual({
        holds_operator: false,
        holds_owner: true,
        owners: 1,
      })
    })

    it('counts no owners and no owner role when neither was loaded', () => {
      expect(
        mockMembership().ownershipOf({
          organization: null,
          role: null,
        }),
      ).toEqual({
        holds_operator: false,
        holds_owner: false,
        owners: 0,
      })
    })
  })

  describe('describe', () => {
    it('shows the member with its role, person and verdicts', () => {
      const membership = mockMembership()

      expect(membership.describe(relations(), ADMIN)).toEqual({
        can: {
          change_role: {
            allowed: true,
            reason: null,
          },
          delete: {
            allowed: true,
            reason: null,
          },
        },
        created_at: membership.created_at,
        membership_id: membership.membership_id,
        role: {
          key: 'member',
          name: 'Member',
          role_id: membership.role_id,
        },
        status: 'active',
        user: {
// turystack:if email_required
          email: 'ana@acme.test',
// turystack:else
          phone: '+5511998877665',
// turystack:end
          name: 'Ana Ribeiro',
          user_id: membership.user_id,
        },
        workspace: null,
      })
    })

    it('shows the workspace a scoped member works in', () => {
      const described = mockMembership({
        workspace_id: WORKSPACE_ID,
      }).describe(
        relations({
          workspace: {
            name: 'Operações',
            workspace_id: WORKSPACE_ID,
          },
        }),
        ADMIN,
      )

      expect(described.workspace).toEqual({
        name: 'Operações',
        workspace_id: WORKSPACE_ID,
      })
    })

    it('falls back to empty names when the role and the person were not loaded', () => {
      const described = mockMembership().describe(
        relations({
          organization: null,
          role: null,
          user: null,
        }),
        ADMIN,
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

  describe('holdsOwner', () => {
    it('holds the owner only through the shipped owner role', () => {
      expect(Membership.holdsOwner(OWNER_ROLE)).toBe(true)
      expect(
        Membership.holdsOwner({
          key: 'owner',
          organization_id: ORGANIZATION_ID,
        }),
      ).toBe(false)
      expect(
        Membership.holdsOwner({
          key: 'admin',
          organization_id: null,
        }),
      ).toBe(false)
      expect(Membership.holdsOwner(null)).toBe(false)
    })
  })

  describe('holdsOrganization', () => {
    it('is a customer’s owner or the platform’s operator, never a role someone wrote', () => {
      const operator = {
        key: 'operator',
        organization_id: null,
      }

      expect(Membership.holdsOperator(operator)).toBe(true)
      expect(Membership.holdsOrganization(operator)).toBe(true)
      expect(Membership.holdsOrganization(OWNER_ROLE)).toBe(true)
      expect(Membership.holdsOperator(OWNER_ROLE)).toBe(false)
      expect(Membership.holdsOrganization(MEMBER_ROLE)).toBe(false)
      expect(
        Membership.holdsOperator({
          key: 'operator',
          organization_id: ORGANIZATION_ID,
        }),
      ).toBe(false)
      expect(Membership.holdsOrganization(null)).toBe(false)
    })
  })

  describe('ownersOf', () => {
    it('counts only active, organization-wide holders of the owner role', () => {
      expect(
        Membership.ownersOf([
          {
            role: OWNER_ROLE,
            status: 'active',
            workspace_id: null,
          },
          {
            role: OWNER_ROLE,
            status: 'active',
            workspace_id: null,
          },
          {
            role: OWNER_ROLE,
            status: 'suspended',
            workspace_id: null,
          },
          {
            role: OWNER_ROLE,
            status: 'active',
            workspace_id: WORKSPACE_ID,
          },
          {
            role: {
              key: 'admin',
              organization_id: null,
            },
            status: 'active',
            workspace_id: null,
          },
          {
            role: null,
            status: 'active',
            workspace_id: null,
          },
        ]),
      ).toBe(2)
    })
  })

  describe('scopesOf', () => {
    const active = {
      kind: 'customer',
      status: 'active',
    } as const

    it('keeps one entry per organization, through its organization-wide membership', () => {
      const inWorkspace = scoped(
        {
          membership_id: 'mbr_inWorkspace0000000000000',
          workspace_id: WORKSPACE_ID,
        },
        active,
      )
      const whole = scoped(
        {
          membership_id: 'mbr_whole0000000000000000000',
        },
        active,
      )

      expect(
        Membership.scopesOf(
          [
            inWorkspace,
            whole,
          ],
          'customer',
        ).map((held) => held.membership_id),
      ).toEqual([
        'mbr_whole0000000000000000000',
      ])
    })

    it('keeps the first membership when none of them is broader', () => {
      const first = scoped(
        {
          membership_id: 'mbr_first0000000000000000000',
          workspace_id: WORKSPACE_ID,
        },
        active,
      )
      const second = scoped(
        {
          membership_id: 'mbr_second000000000000000000',
          workspace_id: 'wks_00UTbSJtI02dwHTRTFRxWLTM',
        },
        active,
      )
      const whole = scoped(
        {
          membership_id: 'mbr_whole0000000000000000000',
        },
        active,
      )
      const laterWhole = scoped(
        {
          membership_id: 'mbr_laterWhole00000000000000',
        },
        active,
      )

      expect(
        Membership.scopesOf(
          [
            first,
            second,
          ],
          'customer',
        ).map((held) => held.membership_id),
      ).toEqual([
        'mbr_first0000000000000000000',
      ])
      expect(
        Membership.scopesOf(
          [
            whole,
            laterWhole,
          ],
          'customer',
        ).map((held) => held.membership_id),
      ).toEqual([
        'mbr_whole0000000000000000000',
      ])
    })

    it('lists each organization the person serves', () => {
      const here = scoped(
        {
          membership_id: 'mbr_here00000000000000000000',
        },
        active,
      )
      const there = scoped(
        {
          membership_id: 'mbr_there0000000000000000000',
          organization_id: OTHER_ORGANIZATION_ID,
        },
        active,
      )

      expect(
        Membership.scopesOf(
          [
            here,
            there,
          ],
          'customer',
        ),
      ).toHaveLength(2)
    })

    it('leaves out suspended memberships, other kinds and suspended or missing organizations', () => {
      expect(
        Membership.scopesOf(
          [
            scoped(
              {
                status: 'suspended',
              },
              active,
            ),
            scoped(
              {},
              {
                kind: 'platform',
                status: 'active',
              },
            ),
            scoped(
              {},
              {
                kind: 'customer',
                status: 'suspended',
              },
            ),
            scoped({}, null),
          ],
          'customer',
        ),
      ).toEqual([])
    })
  })

  describe('checkIfAdmits', () => {
    const platform = {
      kind: 'platform',
      status: 'active',
    } as const

    it.each([
      'customer',
      'platform',
    ] as const)('refuses an app that serves the %s to a person with no organization of its kind', (kind) => {
      expect(() => Membership.checkIfAdmits([], kind)).toThrow(
        AccessForbiddenException,
      )
    })

    it('admits an operator to the platform', () => {
      expect(() =>
        Membership.checkIfAdmits(
          [
            scoped({}, platform),
          ],
          'platform',
        ),
      ).not.toThrow()
    })

    it('admits a client that serves no organization', () => {
      expect(() => Membership.checkIfAdmits([], null)).not.toThrow()
    })
  })
})

describe('Membership edits', () => {
  const OTHER_ROLE_ID: PrefixedId<'rol'> = 'rol_00UTbRnXx02ycDK28bqmNXUn'

  it('changes the role held, reporting the role before and after', () => {
    const membership = trackEntity(mockMembership())
    const held = membership.role_id

    membership.changeRole(OTHER_ROLE_ID)

    expect(membership.changes()).toEqual({
      role_id: {
        after: OTHER_ROLE_ID,
        before: held,
      },
    })
  })

  it('is not dirty when given the role it holds', () => {
    const membership = trackEntity(mockMembership())

    membership.changeRole(membership.role_id)

    expect(membership.isDirty()).toBe(false)
  })

  it('cannot tell what changed on a membership no repository loaded', () => {
    expect(() => mockMembership().dirtyFields()).toThrow(UntrackedEntityError)
  })
})
