// turystack:file-if company
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { trackEntity } from '@turystack/entity'
import { ContextModule } from '@turystack/nestjs-context'
import { outsideTransaction } from '@turystack/nestjs-database'
import {
  fakeRepository,
  readQuery,
  rolledBackTransaction,
} from '@turystack/nestjs-database/testing'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { sql } from 'drizzle-orm'

import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { SeedIam } from '@/support/iam.seed.js'

import { iamTables } from '@/database.tables.js'
import {
  MEMBER_RELATIONS,
  type Membership,
  MembershipRoleChanged,
  mockMembership,
} from '@/entities/membership/index.js'
import { PERMISSION, PERMISSION_KEYS } from '@/entities/permission/index.js'
import { ChangeMembershipRoleUseCase } from '@/use-cases/membership/change-membership-role/index.js'
import { Role } from '@/entities/role/index.js'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'
const MEMBERSHIP_ID: PrefixedId<'mbr'> = 'mbr_00UTbSdqC02wF1qAH06PRpRo'
const ANA: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'
const OWNER_ROLE_ID: PrefixedId<'rol'> = 'rol_00UTbRnXx02ycDK28bqmNXUm'
const MEMBER_ROLE_ID: PrefixedId<'rol'> = 'rol_00UTbRnXx02ycDK28bqmNXUn'
const SAVED_AT = new Date('2026-09-02T08:00:00.001Z')
const CONSOLE_KEYS = PERMISSION_KEYS.filter((key) => key.startsWith('console:'))
const READ_KEYS = CONSOLE_KEYS.filter((key) => key.endsWith('.read'))

const admin: Actor = {
  permissions: CONSOLE_KEYS,
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7Ob',
}

const memberRole = {
  key: 'member',
  keys: READ_KEYS,
  organization_id: null,
  role_id: MEMBER_ROLE_ID,
}
const ownerRole = {
  key: 'owner',
  keys: CONSOLE_KEYS,
  organization_id: null,
  role_id: OWNER_ROLE_ID,
}

function withRelations(
  role: {
    key: string
    keys: readonly string[]
    role_id: PrefixedId<'rol'>
  },
  owners: number,
) {
  return Object.assign(
    trackEntity(
      mockMembership({
        role_id: role.role_id,
      }),
    ),
    {
      organization: {
        memberships: Array.from(
          {
            length: owners,
          },
          () => ({
            role: {
              key: 'owner',
              organization_id: null,
            },
            status: 'active' as const,
// turystack:if workspaces
            workspace_id: null,
// turystack:end
          }),
        ),
      },
      role: {
        key: role.key,
        name: role.key,
        organization_id: null,
        role_id: role.role_id,
        role_permissions: role.keys.map((key) => ({
          permission: {
            key,
          },
        })),
      },
      user: {
        email: 'ana@acme.test',
        name: 'Ana Ribeiro',
        user_id: ANA,
      },
// turystack:if workspaces
      workspace: null,
// turystack:end
    },
  )
}

function updateMembershipRole(owners: number) {
  const findByIdOrThrow = vi.fn().mockResolvedValue(withRelations(memberRole, owners - 1))
  const findFirstOrThrow = vi.fn().mockResolvedValue(withRelations(ownerRole, owners))
  const membershipRepository = fakeRepository<'iam_membership'>({
    findByIdOrThrow,
    findFirstOrThrow,
    findMany: [],
    update: vi.fn(async (membership: Membership) => {
      membership.updated_at = SAVED_AT

      return trackEntity(membership)
    }),
  })

  return {
    findByIdOrThrow,
    findFirstOrThrow,
    membershipRepository,
    updateMembershipRole: new ChangeMembershipRoleUseCase(membershipRepository, publisherService),
  }
}

describe('ChangeMembershipRoleUseCase', () => {
  beforeEach(() => {
    vi.mocked(publisherService.publish).mockClear()
  })

  it('locks the organization’s memberships before reading the owners it counts', async () => {
    const { membershipRepository, updateMembershipRole: update } =
      updateMembershipRole(2)

    await update.execute({
      actor: admin,
      membership_id: MEMBERSHIP_ID,
      organization_id: ORGANIZATION_ID,
      role: memberRole,
    }, SYSTEM)

    const [lock] = vi.mocked(membershipRepository.findMany).mock.calls[0] ?? []
    const lockedAt = vi.mocked(membershipRepository.findMany).mock
      .invocationCallOrder[0]
    const readAt = vi.mocked(membershipRepository.findFirstOrThrow).mock
      .invocationCallOrder[0]

    expect(lock?.lock).toBe('update')
    expect(readQuery(lock).where).toEqual({
// turystack:if workspaces
      and: [
        {
          eq: [
            'organization_id',
            ORGANIZATION_ID,
          ],
        },
        {
          isNull: 'workspace_id',
        },
      ],
// turystack:else
      eq: [
        'organization_id',
        ORGANIZATION_ID,
      ],
// turystack:end
    })
    expect(lockedAt).toBeLessThan(readAt ?? 0)
  })

  it('moves one of several owners to another role, and answers the member as it now stands', async () => {
    const {
      findByIdOrThrow,
      findFirstOrThrow,
      membershipRepository,
      updateMembershipRole: update,
    } = updateMembershipRole(2)

    const member = await update.execute({
      actor: admin,
      membership_id: MEMBERSHIP_ID,
      organization_id: ORGANIZATION_ID,
      role: memberRole,
    }, SYSTEM)

    const [found, notFound] = findFirstOrThrow.mock.calls[0] ?? []
    const [rereadId, rereadNotFound, reread] = findByIdOrThrow.mock.calls[0] ?? []

    expect(
      vi.mocked(membershipRepository.update).mock.calls[0]?.[0],
    ).toMatchObject({
      membership_id: MEMBERSHIP_ID,
      role_id: MEMBER_ROLE_ID,
    })
    expect(member.role).toEqual({
      key: 'member',
      name: 'member',
      role_id: MEMBER_ROLE_ID,
    })
    expect(readQuery(found).where).toEqual({
      and: [
        {
          eq: [
            'membership_id',
            MEMBERSHIP_ID,
          ],
        },
        {
          eq: [
            'organization_id',
            ORGANIZATION_ID,
          ],
        },
      ],
    })
    expect(found.with).toBe(MEMBER_RELATIONS)
    expect(rereadId).toBe(MEMBERSHIP_ID)
    expect(reread.with).toBe(MEMBER_RELATIONS)
    expect(notFound()).toBeInstanceOf(iamExceptions.membershipNotFound)
    expect(rereadNotFound()).toBeInstanceOf(iamExceptions.membershipNotFound)
    expect(publisherService.publish).toHaveBeenCalledWith(
      MembershipRoleChanged,
      expect.objectContaining({
        changes: {
          role_id: {
            after: MEMBER_ROLE_ID,
            before: OWNER_ROLE_ID,
          },
        },
        identifier:
          'mbr_00UTbSdqC02wF1qAH06PRpRo#2026-09-02T08:00:00.001Z',
      }),
    )
  })

  it('refuses to move the last owner off the owner role, and writes nothing', async () => {
    const { membershipRepository, updateMembershipRole: update } =
      updateMembershipRole(1)

    await expect(
      update.execute({
        actor: admin,
        membership_id: MEMBERSHIP_ID,
        organization_id: ORGANIZATION_ID,
        role: memberRole,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.lastOwner)
    expect(membershipRepository.update).not.toHaveBeenCalled()
  })

  it('lets the last owner keep the owner role, writing, rereading and publishing nothing', async () => {
    const {
      findByIdOrThrow,
      findFirstOrThrow,
      membershipRepository,
      updateMembershipRole: update,
    } = updateMembershipRole(1)

    const member = await update.execute({
      actor: admin,
      membership_id: MEMBERSHIP_ID,
      organization_id: ORGANIZATION_ID,
      role: ownerRole,
    }, SYSTEM)

    expect(member.role).toEqual({
      key: 'owner',
      name: 'owner',
      role_id: OWNER_ROLE_ID,
    })
    expect(findFirstOrThrow).toHaveBeenCalledTimes(1)
    expect(findByIdOrThrow).not.toHaveBeenCalled()
    expect(membershipRepository.update).not.toHaveBeenCalled()
    expect(publisherService.publish).not.toHaveBeenCalled()
  })

  it('refuses a member whose role grants more than the actor holds', async () => {
    const { membershipRepository, updateMembershipRole: update } =
      updateMembershipRole(2)

    await expect(
      update.execute({
        actor: {
          permissions: READ_KEYS,
          user_id: admin.user_id,
        },
        membership_id: MEMBERSHIP_ID,
        organization_id: ORGANIZATION_ID,
        role: memberRole,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleAboveYours)
    expect(membershipRepository.update).not.toHaveBeenCalled()
  })

  it('refuses a new role granting more than the actor holds, even on their own membership', async () => {
    const { membershipRepository, updateMembershipRole: update } =
      updateMembershipRole(2)

    await expect(
      update.execute({
        actor: {
          permissions: [
            PERMISSION.console.member.change_role,
          ],
          user_id: ANA,
        },
        membership_id: MEMBERSHIP_ID,
        organization_id: ORGANIZATION_ID,
        role: ownerRole,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleAboveYours)
    expect(membershipRepository.update).not.toHaveBeenCalled()
  })
})

describe('ChangeMembershipRoleUseCase, on the database', () => {
  const OWNER_KEYS = Role.grantedKeys(
    PERMISSION_KEYS.filter((key) => key.startsWith('console:')),
  )

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ChangeMembershipRoleUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let changeMembershipRole: ChangeMembershipRoleUseCase

  async function shippedRole(key: string) {
    const role = await database.repository('iam_role').findFirstOrThrow(
      { ...SYSTEM,
        where: (fields, { and, eq, isNull }) =>
          and(eq(fields.key, key), isNull(fields.organization_id)),
        with: {
          role_permissions: {
            with: {
              permission: {
                columns: {
                  key: true,
                },
              },
            },
          },
        },
      },
      () => new Error(`no shipped role ${key}`),
    )

    return {
      key: role.key,
      keys: Role.keysOf(role.role_permissions),
      organization_id: role.organization_id,
      role_id: role.role_id,
    }
  }

  async function acmeWith(roles: string[]) {
    const organization = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: 'Acme',
      slug: 'acme',
      status: 'active',
// turystack:if workspaces
      workspace_mode: 'single',
// turystack:end
    }, SYSTEM)
    const memberships = []

    for (const [index, key] of roles.entries()) {
      const user = await database.repository('iam_user').insert({
        ...mockUserContacts(`person-${index}@acme.test`),
        name: `Person ${index}`,
      }, SYSTEM)

      memberships.push(
        await database.repository('iam_membership').insert({
          organization_id: organization.organization_id,
          role_id: (await shippedRole(key)).role_id,
          status: 'active',
          user_id: user.user_id,
// turystack:if workspaces
          workspace_id: null,
// turystack:end
        }, SYSTEM),
      )
    }

    return {
      memberships,
      organization_id: organization.organization_id,
    }
  }

  async function roleHeldBy(membershipId: PrefixedId<'mbr'>) {
    const held = await database
      .repository('iam_membership')
      .findByIdOrThrow(membershipId, () => new Error('no membership'), SYSTEM)

    return held.role_id
  }

  function lockFromAnotherTransaction(organizationId: PrefixedId<'org'>) {
    return outsideTransaction(() =>
      rolledBackTransaction(async () => {
        await database.repository('iam_membership').findMany({ ...SYSTEM,
          lock: 'update',
// turystack:if workspaces
          where: (fields, { and, eq, isNull }) =>
            and(
              eq(fields.organization_id, organizationId),
              isNull(fields.workspace_id),
            ),
// turystack:else
          where: (fields, { eq }) => eq(fields.organization_id, organizationId),
// turystack:end
        })
      }),
    )
  }

  async function waitingOnALock() {
    const [activity] = await outsideTransaction(() =>
      database
        .repository('iam_membership')
        .raw(
          sql`select count(*)::int as waiting from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`, {
          unscoped: true,
        }),
    )

    return Number(activity?.waiting ?? 0) > 0
  }

  async function blockedOrSettled(attempt: Promise<void>) {
    let settled = false
    let waiting = false

    attempt.then(
      () => {
        settled = true
      },
      () => {
        settled = true
      },
    )

    while (!(settled || waiting)) {
      waiting = await waitingOnALock()
    }

    return settled ? 'taken' : 'waiting'
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    changeMembershipRole = database.get(ChangeMembershipRoleUseCase)
  })

  databaseTest('refuses to move the last owner off the owner role, and the stored role stays', async () => {
    const acme = await acmeWith([
      'owner',
      'member',
    ])
    const [owner] = acme.memberships

    await expect(
      changeMembershipRole.execute({
        actor: {
          permissions: OWNER_KEYS,
          user_id: owner?.user_id ?? '',
        },
        membership_id: owner?.membership_id ?? '',
        organization_id: acme.organization_id,
        role: await shippedRole('member'),
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.lastOwner)
    expect(await roleHeldBy(owner?.membership_id ?? '')).toBe(
      owner?.role_id,
    )
  })

  databaseTest('moves one of two owners to another role, stored and answered', async () => {
    const acme = await acmeWith([
      'owner',
      'owner',
    ])
    const [first, second] = acme.memberships
    const member = await shippedRole('member')

    const changed = await changeMembershipRole.execute({
      actor: {
        permissions: OWNER_KEYS,
        user_id: second?.user_id ?? '',
      },
      membership_id: first?.membership_id ?? '',
      organization_id: acme.organization_id,
      role: member,
    }, SYSTEM)

    expect(await roleHeldBy(first?.membership_id ?? '')).toBe(member.role_id)
    expect(changed.role).toMatchObject({
      key: 'member',
      role_id: member.role_id,
    })
  })

  databaseTest(
    'holds the organization’s memberships locked from its owner count until it commits',
    {
      meta: {
        committed: true,
      },
    },
    async () => {
      const acme = await acmeWith([
        'owner',
        'owner',
      ])
const organizationId = acme.organization_id
      const [first, second] = acme.memberships
      const member = await shippedRole('member')
      const membershipRepository = database.repository('iam_membership')
      const read =
        membershipRepository.findFirstOrThrow.bind(membershipRepository)
      let duringRead: 'taken' | 'waiting' | undefined
      let attempt: Promise<void> | undefined

      expect(
        await blockedOrSettled(lockFromAnotherTransaction(organizationId)),
      ).toBe('taken')

      const spy = vi
        .spyOn(membershipRepository, 'findFirstOrThrow')
        .mockImplementation(async (...argumentsOfRead) => {
          attempt ??= lockFromAnotherTransaction(organizationId)
          duringRead ??= await blockedOrSettled(attempt)

          return read(...argumentsOfRead)
        })

      await changeMembershipRole.execute({
        actor: {
          permissions: OWNER_KEYS,
          user_id: second?.user_id ?? '',
        },
        membership_id: first?.membership_id ?? '',
        organization_id: organizationId,
        role: member,
      }, SYSTEM)
      spy.mockRestore()
      await attempt

      expect(duringRead).toBe('waiting')
      expect(await roleHeldBy(first?.membership_id ?? '')).toBe(
        member.role_id,
      )
    },
  )
})
