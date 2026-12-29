// turystack:file-if company
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { assert, describe, expect, it, vi } from 'vitest'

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
  MembershipDeleted,
  mockMembership,
} from '@/entities/membership/index.js'
import { PERMISSION, PERMISSION_KEYS } from '@/entities/permission/index.js'
import { DeleteMembershipUseCase } from '@/use-cases/membership/delete-membership/index.js'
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
const CONSOLE_KEYS = PERMISSION_KEYS.filter((key) => key.startsWith('console:'))

const admin: Actor = {
  permissions: CONSOLE_KEYS,
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7Ob',
}

function ownerWithRelations(owners: number) {
  return Object.assign(mockMembership(), {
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
      key: 'owner',
      name: 'Owner',
      organization_id: null,
      role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
      role_permissions: CONSOLE_KEYS.map((key) => ({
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
  })
}

function removeMembership(owners: number) {
  const membershipRepository = fakeRepository<'iam_membership'>({
    findFirstOrThrow: ownerWithRelations(owners),
    findMany: [],
    softDeleteById: ownerWithRelations(owners),
  })

  return {
    membershipRepository,
    removeMembership: new DeleteMembershipUseCase(membershipRepository, publisherService),
  }
}

describe('DeleteMembershipUseCase', () => {
  it('locks the organization’s memberships before reading the owners it counts', async () => {
    const { membershipRepository, removeMembership: remove } =
      removeMembership(2)

    await remove.execute({
      actor: admin,
      membership_id: MEMBERSHIP_ID,
      organization_id: ORGANIZATION_ID,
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

  it('soft deletes one of several owners', async () => {
    const { membershipRepository, removeMembership: remove } =
      removeMembership(2)

    await remove.execute({
      actor: admin,
      membership_id: MEMBERSHIP_ID,
      organization_id: ORGANIZATION_ID,
    }, SYSTEM)

    const [query, notFound] =
      vi.mocked(membershipRepository.findFirstOrThrow).mock.calls[0] ?? []

    expect(membershipRepository.softDeleteById).toHaveBeenCalledWith(
      MEMBERSHIP_ID, SYSTEM,
    )
    expect(readQuery(query).where).toEqual({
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
    expect(query?.with).toBe(MEMBER_RELATIONS)
    expect((notFound as () => Error)()).toBeInstanceOf(
      iamExceptions.membershipNotFound,
    )
    expect(publisherService.publish).toHaveBeenCalledWith(
      MembershipDeleted,
      expect.objectContaining({
        identifier: 'mbr_00UTbSdqC02wF1qAH06PRpRo#2026-09-01T14:25:40.000Z',
      }),
    )
  })

  it('refuses to remove the last owner, even on their own, and deletes nothing', async () => {
    const { membershipRepository, removeMembership: remove } =
      removeMembership(1)

    await expect(
      remove.execute({
        actor: {
          permissions: [],
          user_id: ANA,
        },
        membership_id: MEMBERSHIP_ID,
        organization_id: ORGANIZATION_ID,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.lastOwner)
    expect(membershipRepository.softDeleteById).not.toHaveBeenCalled()
  })

  it('refuses a member whose role grants more than the actor holds', async () => {
    const { membershipRepository, removeMembership: remove } =
      removeMembership(2)

    await expect(
      remove.execute({
        actor: {
          permissions: [
            PERMISSION.console.member.remove,
          ],
          user_id: admin.user_id,
        },
        membership_id: MEMBERSHIP_ID,
        organization_id: ORGANIZATION_ID,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleAboveYours)
    expect(membershipRepository.softDeleteById).not.toHaveBeenCalled()
  })
})

describe('DeleteMembershipUseCase, on the database', () => {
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
      DeleteMembershipUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let deleteMembership: DeleteMembershipUseCase

  async function shippedRole(key: string) {
    const role = await database.repository('iam_role').findFirst({ ...SYSTEM,
      where: (fields, { and, eq, isNull }) =>
        and(eq(fields.key, key), isNull(fields.organization_id)),
    })

    assert(role, `no shipped role ${key}`)

        return role.role_id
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
          role_id: await shippedRole(key),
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

  async function live(organizationId: PrefixedId<'org'>) {
    return database.repository('iam_membership').findMany({ ...SYSTEM,
      where: (fields, { eq }) => eq(fields.organization_id, organizationId),
    })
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
    deleteMembership = database.get(DeleteMembershipUseCase)
  })

  databaseTest('refuses to remove the last owner, and the membership stays', async () => {
    const acme = await acmeWith([
      'owner',
      'member',
    ])
    const [owner] = acme.memberships

    await expect(
      deleteMembership.execute({
        actor: {
          permissions: OWNER_KEYS,
          user_id: owner?.user_id ?? '',
        },
        membership_id: owner?.membership_id ?? '',
        organization_id: acme.organization_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.lastOwner)
    expect(await live(acme.organization_id)).toHaveLength(2)
  })

  databaseTest('removes one of two owners as a soft delete the live reads no longer see', async () => {
    const acme = await acmeWith([
      'owner',
      'owner',
    ])
    const [first, second] = acme.memberships

    await deleteMembership.execute({
      actor: {
        permissions: OWNER_KEYS,
        user_id: second?.user_id ?? '',
      },
      membership_id: first?.membership_id ?? '',
      organization_id: acme.organization_id,
    }, SYSTEM)

    const removed = await database.repository('iam_membership').findFirst({ ...SYSTEM,
      where: (fields, { eq }) =>
        eq(fields.membership_id, first?.membership_id ?? ''),
      withDeleted: true,
    })

    expect(removed?.membership_id).toBe(first?.membership_id)
    expect(
      (await live(acme.organization_id)).map((held) => held.membership_id),
    ).toEqual([
      second?.membership_id,
    ])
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
      const [first, second] = acme.memberships
      const membershipRepository = database.repository('iam_membership')
      const read =
        membershipRepository.findFirstOrThrow.bind(membershipRepository)
      let duringRead: 'taken' | 'waiting' | undefined
      let attempt: Promise<void> | undefined

      expect(
        await blockedOrSettled(lockFromAnotherTransaction(acme.organization_id)),
      ).toBe('taken')

      const spy = vi
        .spyOn(membershipRepository, 'findFirstOrThrow')
        .mockImplementation(async (...argumentsOfRead) => {
          attempt ??= lockFromAnotherTransaction(acme.organization_id)
          duringRead ??= await blockedOrSettled(attempt)

          return read(...argumentsOfRead)
        })

      await deleteMembership.execute({
        actor: {
          permissions: OWNER_KEYS,
          user_id: second?.user_id ?? '',
        },
        membership_id: first?.membership_id ?? '',
        organization_id: acme.organization_id,
      }, SYSTEM)
      spy.mockRestore()
      await attempt

      expect(duringRead).toBe('waiting')
      expect(await live(acme.organization_id)).toHaveLength(1)
    },
  )
})
