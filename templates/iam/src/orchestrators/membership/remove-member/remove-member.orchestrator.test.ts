// turystack:file-if company
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { assert, describe, expect, it, vi } from 'vitest'
import type { Actor } from '@/support/iam.authority.js'
import { RemoveMemberOrchestrator } from '@/orchestrators/membership/remove-member/index.js'
import { DeleteMembershipUseCase } from '@/use-cases/membership/delete-membership/index.js'
import { RevokeSessionsUseCase } from '@/use-cases/session/revoke-sessions/index.js'
import { ContextModule } from '@turystack/nestjs-context'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { SeedIam } from '@/support/iam.seed.js'
import { iamTables } from '@/database.tables.js'
import { PERMISSION_KEYS } from '@/entities/permission/index.js'
import { Role } from '@/entities/role/index.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'

const actor: Actor = {
  permissions: [],
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7Ob',
}

describe('RemoveMemberOrchestrator', () => {
  it('removes the member, and ends the sessions that act for that organization alone', async () => {
    const removeMembership = {
      execute: vi.fn().mockResolvedValue({
        organization_id: ORGANIZATION_ID,
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7M9',
      }),
    }
    const revokeSessions = {
      execute: vi.fn().mockResolvedValue({
        revoked: 1,
      }),
    }
    const removeMember = new RemoveMemberOrchestrator(
      removeMembership as unknown as DeleteMembershipUseCase,
      revokeSessions as unknown as RevokeSessionsUseCase,
    )
    const input: Parameters<RemoveMemberOrchestrator['execute']>[0] = {
      actor,
      membership_id: 'mbr_00UTbSdqC02wF1qAH06PRpRo',
      organization_id: ORGANIZATION_ID,
    }

    await expect(removeMember.execute(input, SYSTEM)).resolves.toMatchObject({
      user_id: 'usr_00UTbTGAj02vptbQdLyYx7M9',
    })

    expect(removeMembership.execute).toHaveBeenCalledWith(input, SYSTEM)
    expect(revokeSessions.execute).toHaveBeenCalledWith({
      organization_id: ORGANIZATION_ID,
      reason: 'signed_out_elsewhere',
      user_id: 'usr_00UTbTGAj02vptbQdLyYx7M9',
    }, SYSTEM)
  })
})

describe('RemoveMemberOrchestrator, on the database', () => {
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
      RemoveMemberOrchestrator,
      DeleteMembershipUseCase,
      RevokeSessionsUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let removeMember: RemoveMemberOrchestrator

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

  async function remaining(organizationId: PrefixedId<'org'>) {
    return database.repository('iam_membership').findMany({ ...SYSTEM,
      where: (fields, { eq }) => eq(fields.organization_id, organizationId),
    })
  }


  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    removeMember = database.get(RemoveMemberOrchestrator)
  })

  databaseTest('removes one of two owners, then refuses the one left, counting the removed one out', async () => {
    const acme = await acmeWith([
      'owner',
      'owner',
    ])
    const [first, second] = acme.memberships

    await removeMember.execute({
      actor: {
        permissions: OWNER_KEYS,
        user_id: second?.user_id ?? '',
      },
      membership_id: first?.membership_id ?? '',
      organization_id: acme.organization_id,
    }, SYSTEM)

    await expect(
      removeMember.execute({
        actor: {
          permissions: OWNER_KEYS,
          user_id: second?.user_id ?? '',
        },
        membership_id: second?.membership_id ?? '',
        organization_id: acme.organization_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.lastOwner)
    expect(
      (await remaining(acme.organization_id)).map((held) => held.membership_id),
    ).toEqual([
      second?.membership_id,
    ])
  })

  databaseTest(
    'lets only one of two owners removing each other at once go through',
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
    const lock = membershipRepository.findMany.bind(membershipRepository)
    let locks = 0
    let reads = 0
    let release: () => void = () => undefined
    const bothUnderway = new Promise<void>((resolve) => {
      release = resolve
    })
    // The first removal holds its read until the second is underway — at the
    // lock, or past it at its own read without one — so without the lock both
    // count two owners and both remove.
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
      removeMember.execute({
        actor: {
          permissions: OWNER_KEYS,
          user_id: first?.user_id ?? '',
        },
        membership_id: second?.membership_id ?? '',
        organization_id: acme.organization_id,
      }, SYSTEM),
      removeMember.execute({
        actor: {
          permissions: OWNER_KEYS,
          user_id: second?.user_id ?? '',
        },
        membership_id: first?.membership_id ?? '',
        organization_id: acme.organization_id,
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

    expect(refused).toHaveLength(1)
    expect(refused[0]).toBeInstanceOf(iamExceptions.lastOwner)
    expect(await remaining(acme.organization_id)).toHaveLength(1)
  })

  databaseTest('ends the removed member’s sessions in that organization, and leaves their others and everybody else’s', async () => {
    const acme = await acmeWith([
      'owner',
      'member',
    ])
    const [owner, member] = acme.memberships

    assert(owner && member, 'the organization was born without its people')

    const sessionRepository = database.repository('iam_session')

    async function open(userId: PrefixedId<'usr'>, acting: PrefixedId<'org'> | null, refreshTokenHash: string) {
      const session = await sessionRepository.insert({
        client: 'console',
        expires_at: new Date('2100-01-01T00:00:00.000Z'),
        last_used_at: new Date('2026-09-07T09:41:00.000Z'),
        method: '__SESSION_METHOD__',
        organization_id: acting,
        refresh_token_hash: refreshTokenHash,
        status: 'active',
        user_id: userId,
// turystack:if workspaces
        workspace_id: null,
// turystack:end
      }, SYSTEM)

      return session.session_id
    }

    const ended = await open(member.user_id, acme.organization_id, 'member-here')
    const elsewhere = await open(member.user_id, null, 'member-elsewhere')
    const owners = await open(owner.user_id, acme.organization_id, 'owner-here')

    await removeMember.execute({
      actor: {
        permissions: OWNER_KEYS,
        user_id: owner.user_id,
      },
      membership_id: member.membership_id,
      organization_id: acme.organization_id,
    }, {
      reader: {
        kind: 'team',
        organization_id: acme.organization_id,
      },
    })

    const statuses = new Map(
      (await sessionRepository.findMany(SYSTEM)).map((session) => [
        session.session_id,
        session.status,
      ]),
    )

    expect(statuses.get(ended)).toBe('revoked')
    expect(statuses.get(elsewhere)).toBe('active')
    expect(statuses.get(owners)).toBe('active')
  })

  databaseTest('refuses a removal whose actor lacks keys the member’s role grants', async () => {
    const acme = await acmeWith([
      'owner',
      'admin',
    ])
    const [owner, admin] = acme.memberships
    const adminKeys = OWNER_KEYS.filter(
      (key) => key !== 'console:organization.update',
    )

    await expect(
      removeMember.execute({
        actor: {
          permissions: adminKeys,
          user_id: admin?.user_id ?? '',
        },
        membership_id: owner?.membership_id ?? '',
        organization_id: acme.organization_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleAboveYours)
    expect(await remaining(acme.organization_id)).toHaveLength(2)
  })
})
