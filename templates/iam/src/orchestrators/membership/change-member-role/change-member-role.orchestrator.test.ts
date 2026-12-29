// turystack:file-if company
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { assert, describe, expect, it, vi } from 'vitest'
import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { ChangeMemberRoleOrchestrator } from '@/orchestrators/membership/change-member-role/index.js'
import { ChangeMembershipRoleUseCase } from '@/use-cases/membership/change-membership-role/index.js'
import { GetAssignableRoleUseCase } from '@/use-cases/role/get-assignable-role/index.js'
import { ContextModule } from '@turystack/nestjs-context'
// turystack:if localized_content
import {
  CONTENT_REFERENCE_LOCALE,
  databaseRelations,
  databaseSchema,
} from '__SCOPE__/database'
// turystack:else
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
// turystack:end
import { SeedIam } from '@/support/iam.seed.js'
import { iamTables } from '@/database.tables.js'
import { PERMISSION_KEYS } from '@/entities/permission/index.js'
// turystack:if localized_content
import { mockShippedRoleTexts, Role } from '@/entities/role/index.js'
// turystack:else
import { Role } from '@/entities/role/index.js'
// turystack:end
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'
const MEMBERSHIP_ID: PrefixedId<'mbr'> = 'mbr_00UTbSdqC02wF1qAH06PRpRo'
const ROLE_ID: PrefixedId<'rol'> = 'rol_00UTbRnXx02ycDK28bqmNXUn'

const actor: Actor = {
  permissions: [],
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7Ob',
}
const role = {
  key: 'member',
  keys: [],
  name: 'Member',
  organization_id: null,
  role_id: ROLE_ID,
}

function changeMemberRole(getRole = vi.fn().mockResolvedValue(role)) {
  const order: string[] = []
  const getAssignableRole = {
    execute: vi.fn(async (...input: unknown[]) => {
      order.push('role')

      return getRole(...input)
    }),
  }
  const updateMembershipRole = {
    execute: vi.fn(async () => {
      order.push('update')

      return {
        membership_id: MEMBERSHIP_ID,
      }
    }),
  }

  return {
    changeMemberRole: new ChangeMemberRoleOrchestrator(
      getAssignableRole as unknown as GetAssignableRoleUseCase,
      updateMembershipRole as unknown as ChangeMembershipRoleUseCase,
    ),
    getAssignableRole,
    order,
    updateMembershipRole,
  }
}

describe('ChangeMemberRoleOrchestrator', () => {
  it('reads the role as assignable there, then moves the member onto it', async () => {
    const {
      changeMemberRole: change,
      getAssignableRole,
      order,
      updateMembershipRole,
    } = changeMemberRole()

    await expect(
      change.execute({
        actor,
        membership_id: MEMBERSHIP_ID,
        organization_id: ORGANIZATION_ID,
        role_id: ROLE_ID,
      }, SYSTEM),
    ).resolves.toEqual({
      membership_id: MEMBERSHIP_ID,
    })
    expect(order).toEqual([
      'role',
      'update',
    ])
    expect(getAssignableRole.execute).toHaveBeenCalledWith({
      organization_id: ORGANIZATION_ID,
      role_id: ROLE_ID,
    }, SYSTEM)
    expect(updateMembershipRole.execute).toHaveBeenCalledWith({
      actor,
      membership_id: MEMBERSHIP_ID,
      organization_id: ORGANIZATION_ID,
      role,
    }, SYSTEM)
  })

  it('moves nobody when the role is not assignable in the organization', async () => {
    const { changeMemberRole: change, updateMembershipRole } = changeMemberRole(
      vi.fn().mockRejectedValue(new iamExceptions.outOfScope()),
    )

    await expect(
      change.execute({
        actor,
        membership_id: MEMBERSHIP_ID,
        organization_id: ORGANIZATION_ID,
        role_id: ROLE_ID,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.outOfScope)
    expect(updateMembershipRole.execute).not.toHaveBeenCalled()
  })
})

describe('ChangeMemberRoleOrchestrator, on the database', () => {
  // What an owner holds once seeded: the console's keys and the profile pair of
  // every audience organizations serve.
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
      ChangeMemberRoleOrchestrator,
      GetAssignableRoleUseCase,
      SeedIam,
      ChangeMembershipRoleUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let changeMemberRole: ChangeMemberRoleOrchestrator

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


  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    changeMemberRole = database.get(ChangeMemberRoleOrchestrator)
  })

  databaseTest('steps one of two owners down, then refuses the one left, and keeps the role stored', async () => {
    const acme = await acmeWith([
      'owner',
      'owner',
    ])
    const [first, second] = acme.memberships
    const member = await shippedRole('member')
    const actor: Actor = {
      permissions: OWNER_KEYS,
      user_id: second?.user_id ?? '',
    }

    const changed = await changeMemberRole.execute({
      actor,
      membership_id: first?.membership_id ?? '',
      organization_id: acme.organization_id,
      role_id: member,
    }, SYSTEM)

    await expect(
      changeMemberRole.execute({
        actor,
        membership_id: second?.membership_id ?? '',
        organization_id: acme.organization_id,
        role_id: member,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.lastOwner)

    const stored = await database.repository('iam_membership').findById(
      second?.membership_id ?? '', SYSTEM,
    )

    expect(changed.role).toEqual({
      key: 'member',
// turystack:if localized_content
      name: mockShippedRoleTexts().get('member')?.name[
        CONTENT_REFERENCE_LOCALE
      ],
// turystack:else
      name: 'Member',
// turystack:end
      role_id: member,
    })
    expect(changed.can.delete).toMatchObject({
      allowed: true,
    })
    expect(stored?.role_id).toBe(await shippedRole('owner'))
  })

  databaseTest(
    'lets only one of two owners stepping each other down at once go through',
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
    const member = await shippedRole('member')
    const owner = await shippedRole('owner')
    const membershipRepository = database.repository('iam_membership')
    const read =
      membershipRepository.findFirstOrThrow.bind(membershipRepository)
    const lock = membershipRepository.findMany.bind(membershipRepository)
    let locks = 0
    let reads = 0
    let release: () => void = () => undefined
    const bothUnderway = new Promise<void>((resolve) => {
      release = resolve
    })
    // The first change holds its read until the second is underway — at the
    // lock, or past it at its own read without one — so without the lock both
    // count two owners and both step down.
    const settle = () => {
      const underway = locks >= 2 || reads >= 2

      if (underway) {
        release()
      }
    }
    const lockSpy = vi
      .spyOn(membershipRepository, 'findMany')
      .mockImplementation((...argumentsOfLock) => {
        const [read] = argumentsOfLock

        if (read?.lock === 'update') {
          locks += 1
          settle()
        }

        return lock(...argumentsOfLock)
      })
    const spy = vi
      .spyOn(membershipRepository, 'findFirstOrThrow')
      .mockImplementation(async (...argumentsOfRead) => {
        const held = await read(...argumentsOfRead)

        reads += 1
        settle()
        await bothUnderway

        return held
      })

    const outcomes = await Promise.allSettled([
      changeMemberRole.execute({
        actor: {
          permissions: OWNER_KEYS,
          user_id: first?.user_id ?? '',
        },
        membership_id: second?.membership_id ?? '',
        organization_id: acme.organization_id,
        role_id: member,
      }, SYSTEM),
      changeMemberRole.execute({
        actor: {
          permissions: OWNER_KEYS,
          user_id: second?.user_id ?? '',
        },
        membership_id: first?.membership_id ?? '',
        organization_id: acme.organization_id,
        role_id: member,
      }, SYSTEM),
    ])
    const refused = outcomes.flatMap((outcome) =>
      outcome.status === 'rejected'
        ? [
            outcome.reason,
          ]
        : [],
    )

    spy.mockRestore()
    lockSpy.mockRestore()

    const owners = await database.repository('iam_membership').findMany({ ...SYSTEM,
      where: (fields, { and, eq }) =>
        and(eq(fields.organization_id, acme.organization_id), eq(fields.role_id, owner)),
    })

    expect(refused).toHaveLength(1)
    expect(refused[0]).toBeInstanceOf(iamExceptions.lastOwner)
    expect(owners).toHaveLength(1)
  })

  databaseTest('refuses a platform role, moving nobody', async () => {
    const acme = await acmeWith([
      'owner',
      'admin',
    ])
    const [owner, admin] = acme.memberships

    await expect(
      changeMemberRole.execute({
        actor: {
          permissions: OWNER_KEYS,
          user_id: owner?.user_id ?? '',
        },
        membership_id: admin?.membership_id ?? '',
        organization_id: acme.organization_id,
        role_id: await shippedRole('operator'),
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.outOfScope)
  })
})
