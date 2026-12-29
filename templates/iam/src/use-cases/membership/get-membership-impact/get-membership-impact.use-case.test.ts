// turystack:file-if company
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { assert, describe, expect, it, vi } from 'vitest'
import { ACTION_IMPACT_SAMPLE_MAX } from '@turystack/fields'
import { fixedClock } from '@turystack/nestjs-context/testing'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { MEMBER_RELATIONS, mockMembership } from '@/entities/membership/index.js'
import { PERMISSION, PERMISSION_KEYS } from '@/entities/permission/index.js'
import { mockSession } from '@/entities/session/index.js'
import { GetMembershipImpactUseCase } from '@/use-cases/membership/get-membership-impact/index.js'
import { ContextModule } from '@turystack/nestjs-context'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { SeedIam } from '@/support/iam.seed.js'
import { iamTables } from '@/database.tables.js'
import { Role } from '@/entities/role/index.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const NOW = new Date('2026-09-07T09:41:00.000Z')
const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'
const MEMBERSHIP_ID: PrefixedId<'mbr'> = 'mbr_00UTbSdqC02wF1qAH06PRpRo'
const ANA: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'
const CONSOLE_KEYS = PERMISSION_KEYS.filter((key) => key.startsWith('console:'))

const admin: Actor = {
  permissions: CONSOLE_KEYS,
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7Ob',
}

function ownerWithRelations({
  key = 'owner',
  owners = 1,
  sessions = [],
}: {
  key?: 'operator' | 'owner'
  owners?: number
  sessions?: ReturnType<typeof mockSession>[]
} = {}) {
  return Object.assign(mockMembership(), {
    organization: {
      memberships: Array.from(
        {
          length: owners,
        },
        () => ({
          role: {
            key,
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
      key,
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
      sessions,
      user_id: ANA,
    },
// turystack:if workspaces
    workspace: null,
// turystack:end
  })
}

function sessionsOf(query: unknown) {
  return (
    query as {
      with: {
        user: {
          with: {
            sessions: unknown
          }
        }
      }
    }
  ).with.user.with.sessions
}

function getMemberImpact(held: unknown) {
  const membershipRepository = fakeRepository<'iam_membership'>({
    findFirstOrThrow: held,
  })

  return {
    getMemberImpact: new GetMembershipImpactUseCase(membershipRepository, fixedClock(NOW)),
    membershipRepository,
  }
}

describe('GetMembershipImpactUseCase', () => {
  it('blocks removing the last owner, and samples the live sessions it would end', async () => {
    const sessions = Array.from(
      {
        length: ACTION_IMPACT_SAMPLE_MAX + 1,
      },
      (_, index) =>
        mockSession({
          device: index === 0 ? null : `Chrome ${index}`,
          session_id: `ses_${String(index).padStart(24, '0')}`,
        }),
    )
    const { getMemberImpact: get } = getMemberImpact(
      ownerWithRelations({
        sessions,
      }),
    )

    const impact = await get.execute({
      action: 'delete',
      actor: admin,
      membership_id: MEMBERSHIP_ID,
      organization_id: ORGANIZATION_ID,
    }, SYSTEM)

    expect(impact).toMatchObject({
      action: 'delete',
      blocking: [
        {
          code: iamExceptions.lastOwner.code,
          count: 1,
        },
      ],
      notice: null,
      reversible: true,
    })
    expect(impact.impacted).toEqual([
      {
        count: ACTION_IMPACT_SAMPLE_MAX + 1,
        kind: 'session',
        sample: sessions.slice(0, ACTION_IMPACT_SAMPLE_MAX).map((session) => ({
          id: session.session_id,
          label: session.device ?? session.client,
        })),
      },
    ])
    expect(impact.impacted[0]?.sample[0]?.label).toBe('console')
  })

  it('blocks removing the last operator of the platform', async () => {
    const { getMemberImpact: get } = getMemberImpact(
      ownerWithRelations({
        key: 'operator',
      }),
    )

    const impact = await get.execute({
      action: 'delete',
      actor: admin,
      membership_id: MEMBERSHIP_ID,
      organization_id: ORGANIZATION_ID,
    }, SYSTEM)

    expect(impact.blocking).toEqual([
      {
        code: iamExceptions.lastOperator.code,
        count: 1,
      },
    ])
  })

  it('blocks a member whose role grants more than the actor holds', async () => {
    const { getMemberImpact: get } = getMemberImpact(
      ownerWithRelations({
        owners: 2,
      }),
    )

    const impact = await get.execute({
      action: 'delete',
      actor: {
        permissions: [
          PERMISSION.console.member.remove,
        ],
        user_id: admin.user_id,
      },
      membership_id: MEMBERSHIP_ID,
      organization_id: ORGANIZATION_ID,
    }, SYSTEM)

    expect(impact.blocking).toEqual([
      {
        code: iamExceptions.roleAboveYours.code,
        count: 1,
      },
    ])
    expect(impact.impacted).toEqual([])
  })

  it('blocks nothing for one of several owners, and warns a person leaving on their own', async () => {
    const { getMemberImpact: get } = getMemberImpact(
      ownerWithRelations({
        owners: 2,
      }),
    )

    const impact = await get.execute({
      action: 'delete',
      actor: {
        permissions: [],
        user_id: ANA,
      },
      membership_id: MEMBERSHIP_ID,
      organization_id: ORGANIZATION_ID,
    }, SYSTEM)

    expect(impact.blocking).toEqual([])
    expect(impact.notice).toBe('iam.removes_yourself')
  })

  it('reads the member with their live sessions in the organization, most recent first', async () => {
    const { getMemberImpact: get, membershipRepository } = getMemberImpact(
      ownerWithRelations(),
    )

    await get.execute({
      action: 'delete',
      actor: admin,
      membership_id: MEMBERSHIP_ID,
      organization_id: ORGANIZATION_ID,
    }, SYSTEM)

    const [query, notFound] =
      vi.mocked(membershipRepository.findFirstOrThrow).mock.calls[0] ?? []
    const sessions = readQuery(sessionsOf(query))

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
    expect(query?.with).toMatchObject({
      organization: MEMBER_RELATIONS.organization,
      role: MEMBER_RELATIONS.role,
// turystack:if workspaces
      workspace: MEMBER_RELATIONS.workspace,
// turystack:end
    })
    expect(sessions.where).toEqual({
      and: [
        {
          eq: [
            'organization_id',
            ORGANIZATION_ID,
          ],
        },
        {
          eq: [
            'status',
            'active',
          ],
        },
        {
          gt: [
            'expires_at',
            NOW,
          ],
        },
      ],
    })
    expect(sessions.orderBy).toEqual({
      desc: 'last_used_at',
    })
    expect((notFound as () => Error)()).toBeInstanceOf(
      iamExceptions.membershipNotFound,
    )
  })

  it('counts no session when the member comes without their person', async () => {
    const { getMemberImpact: get } = getMemberImpact(
      Object.assign(
        ownerWithRelations({
          owners: 2,
        }),
        {
          user: null,
        },
      ),
    )

    const impact = await get.execute({
      action: 'delete',
      actor: admin,
      membership_id: MEMBERSHIP_ID,
      organization_id: ORGANIZATION_ID,
    }, SYSTEM)

    expect(impact.impacted).toEqual([])
  })
})

describe('GetMembershipImpactUseCase, on the database', () => {
  // What an owner holds once seeded: the console's keys and the profile pair of
  // every audience organizations serve.
  const OWNER_KEYS = Role.grantedKeys(
    PERMISSION_KEYS.filter((key) => key.startsWith('console:')),
  )
  const FAR_FUTURE = new Date('2100-01-01T00:00:00.000Z')

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      GetMembershipImpactUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let getMemberImpact: GetMembershipImpactUseCase

  async function shippedRole(key: string) {
    const role = await database.repository('iam_role').findFirst({ ...SYSTEM,
      where: (fields, { and, eq, isNull }) =>
        and(eq(fields.key, key), isNull(fields.organization_id)),
    })

    assert(role, `no shipped role ${key}`)

        return role.role_id
  }

  async function organization(slug: string) {
    return database.repository('iam_organization').insert({
      kind: 'customer',
      name: slug,
      slug,
      status: 'active',
// turystack:if workspaces
      workspace_mode: 'single',
// turystack:end
    }, SYSTEM)
  }

  async function session(
    userId: PrefixedId<'usr'>,
    organizationId: PrefixedId<'org'>,
    overrides: {
      expires_at?: Date
      last_used_at?: Date
      status?: 'active' | 'revoked'
    } = {},
  ) {
    const revoked = overrides.status === 'revoked'

    return database.repository('iam_session').insert({
      client: 'console',
      device: `device of ${organizationId.slice(0, 4)}`,
      expires_at: overrides.expires_at ?? FAR_FUTURE,
      last_used_at:
        overrides.last_used_at ?? new Date('2026-09-01T00:00:00.000Z'),
      method: '__SESSION_METHOD__',
      organization_id: organizationId,
      refresh_token_hash: `hash-${Math.random()}`,
      revoke_reason: revoked ? 'sign_out' : null,
      revoked_at: revoked ? new Date('2026-09-01T00:00:00.000Z') : null,
      status: overrides.status ?? 'active',
      user_id: userId,
    }, SYSTEM)
  }


  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    getMemberImpact = database.get(GetMembershipImpactUseCase)
  })

  databaseTest('counts only the member’s live sessions in this organization, most recent first, and blocks the last owner', async () => {
    const acme = await organization('acme')
    const globex = await organization('globex')
    const ana = await database.repository('iam_user').insert({
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana Ribeiro',
    }, SYSTEM)
    const held = await database.repository('iam_membership').insert({
      organization_id: acme.organization_id,
      role_id: await shippedRole('owner'),
      status: 'active',
      user_id: ana.user_id,
// turystack:if workspaces
      workspace_id: null,
// turystack:end
    }, SYSTEM)
    const older = await session(ana.user_id, acme.organization_id, {
      last_used_at: new Date('2026-09-01T00:00:00.000Z'),
    })
    const newer = await session(ana.user_id, acme.organization_id, {
      last_used_at: new Date('2026-09-05T00:00:00.000Z'),
    })
    await session(ana.user_id, acme.organization_id, {
      status: 'revoked',
    })
    await session(ana.user_id, acme.organization_id, {
      expires_at: new Date('2020-01-01T00:00:00.000Z'),
    })
    await session(ana.user_id, globex.organization_id)

    const impact = await getMemberImpact.execute({
      action: 'delete',
      actor: {
        permissions: OWNER_KEYS,
        user_id: ana.user_id,
      },
      membership_id: held.membership_id,
      organization_id: acme.organization_id,
    }, SYSTEM)

    expect(impact.blocking).toEqual([
      {
        code: iamExceptions.lastOwner.code,
        count: 1,
      },
    ])
    expect(impact.notice).toBe('iam.removes_yourself')
    expect(impact.impacted).toEqual([
      {
        count: 2,
        kind: 'session',
        sample: [
          {
            id: newer.session_id,
            label: newer.device,
          },
          {
            id: older.session_id,
            label: older.device,
          },
        ],
      },
    ])
  })

  databaseTest('answers not found for a membership outside the organization', async () => {
    const acme = await organization('acme')
    const globex = await organization('globex')
    const ana = await database.repository('iam_user').insert({
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana Ribeiro',
    }, SYSTEM)
    const held = await database.repository('iam_membership').insert({
      organization_id: globex.organization_id,
      role_id: await shippedRole('owner'),
      status: 'active',
      user_id: ana.user_id,
// turystack:if workspaces
      workspace_id: null,
// turystack:end
    }, SYSTEM)

    await expect(
      getMemberImpact.execute({
        action: 'delete',
        actor: {
          permissions: OWNER_KEYS,
          user_id: ana.user_id,
        },
        membership_id: held.membership_id,
        organization_id: acme.organization_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.membershipNotFound)
  })
})
