import { ACTION_IMPACT_SAMPLE_MAX, type PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'

import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { fixedClock } from '@turystack/nestjs-context/testing'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'

import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { SeedIam } from '@/support/iam.seed.js'

import { iamTables } from '@/database.tables.js'
import { PERMISSION } from '@/entities/permission/index.js'
import { PLATFORM_PERMISSION_KEYS, type Role } from '@/entities/role/index.js'
import { mockSession } from '@/entities/session/index.js'
import { MEMBER_RELATIONS, mockUserRole } from '@/entities/user-role/index.js'
import { GetUserRoleImpactUseCase } from '@/use-cases/user-role/get-user-role-impact/index.js'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}

const NOW = new Date('2026-09-07T09:41:00.000Z')
const USER_ROLE_ID: PrefixedId<'uro'> = 'uro_00UTbSdqC02wF1qAH06PRpRo'
const ANA: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'

const LEAD: Actor = {
  permissions: PLATFORM_PERMISSION_KEYS,
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7Ob',
}

function operatorWithRelations(
  holders: number,
  sessions: ReturnType<typeof mockSession>[] = [],
) {
  return Object.assign(mockUserRole(), {
    role: {
      key: 'operator',
      name: 'Operator',
      role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
      role_permissions: PLATFORM_PERMISSION_KEYS.map((key) => ({
        permission: {
          key,
        },
      })),
      user_roles: Array.from(
        {
          length: holders,
        },
        () => ({
          user_role_id: USER_ROLE_ID,
        }),
      ),
    },
    user: {
      email: 'ana@acme.test',
      name: 'Ana Ribeiro',
      sessions,
      user_id: ANA,
    },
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
  const userRoleRepository = fakeRepository<'iam_user_role'>({
    findFirstOrThrow: held,
  })

  return {
    getMemberImpact: new GetUserRoleImpactUseCase(userRoleRepository, fixedClock(NOW)),
    userRoleRepository,
  }
}

describe('GetUserRoleImpactUseCase', () => {
  it('blocks removing the last operator, and samples the live sessions it would end', async () => {
    const sessions = Array.from(
      {
        length: ACTION_IMPACT_SAMPLE_MAX + 1,
      },
      (_, index) =>
        mockSession({
          client: 'backoffice',
          device: index === 0 ? null : `Chrome ${index}`,
          session_id: `ses_${String(index).padStart(24, '0')}`,
        }),
    )
    const { getMemberImpact: get } = getMemberImpact(
      operatorWithRelations(1, sessions),
    )

    const impact = await get.execute(
      {
        action: 'delete',
        actor: LEAD,
        user_role_id: USER_ROLE_ID,
      },
      SYSTEM,
    )

    expect(impact).toMatchObject({
      action: 'delete',
      blocking: [
        {
          code: iamExceptions.lastOperator.code,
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
    expect(impact.impacted[0]?.sample[0]?.label).toBe('backoffice')
  })

  it('blocks a member whose role grants more than the actor holds', async () => {
    const { getMemberImpact: get } = getMemberImpact(operatorWithRelations(2))

    const impact = await get.execute(
      {
        action: 'delete',
        actor: {
          permissions: [
            PERMISSION.backoffice.member.remove,
          ],
          user_id: LEAD.user_id,
        },
        user_role_id: USER_ROLE_ID,
      },
      SYSTEM,
    )

    expect(impact.blocking).toEqual([
      {
        code: iamExceptions.roleAboveYours.code,
        count: 1,
      },
    ])
    expect(impact.impacted).toEqual([])
  })

  it('blocks nothing for one of several operators, and warns a person leaving on their own', async () => {
    const { getMemberImpact: get } = getMemberImpact(operatorWithRelations(2))

    const impact = await get.execute(
      {
        action: 'delete',
        actor: {
          permissions: [],
          user_id: ANA,
        },
        user_role_id: USER_ROLE_ID,
      },
      SYSTEM,
    )

    expect(impact.blocking).toEqual([])
    expect(impact.notice).toBe('iam.removes_yourself')
  })

  it('reads the member with their live sessions on the backoffice, most recent first', async () => {
    const { getMemberImpact: get, userRoleRepository } = getMemberImpact(
      operatorWithRelations(1),
    )

    await get.execute(
      {
        action: 'delete',
        actor: LEAD,
        user_role_id: USER_ROLE_ID,
      },
      SYSTEM,
    )

    const [query, notFound] =
      vi.mocked(userRoleRepository.findFirstOrThrow).mock.calls[0] ?? []
    const sessions = readQuery(sessionsOf(query))

    expect(readQuery(query).where).toEqual({
      and: [
        {
          eq: [
            'user_role_id',
            USER_ROLE_ID,
          ],
        },
        {
          eq: [
            'audience',
            'platform',
          ],
        },
      ],
    })
    expect(query?.with).toMatchObject({
      role: MEMBER_RELATIONS.role,
    })
    expect(sessions.where).toEqual({
      and: [
        {
          eq: [
            'client',
            'backoffice',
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
      iamExceptions.memberNotFound,
    )
  })

  it('counts no session when the member comes without their person', async () => {
    const { getMemberImpact: get } = getMemberImpact(
      Object.assign(operatorWithRelations(2), {
        user: null,
      }),
    )

    const impact = await get.execute(
      {
        action: 'delete',
        actor: LEAD,
        user_role_id: USER_ROLE_ID,
      },
      SYSTEM,
    )

    expect(impact.impacted).toEqual([])
  })
})

describe('GetUserRoleImpactUseCase, on the database', () => {
  const FAR_FUTURE = new Date('2100-01-01T00:00:00.000Z')

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      GetUserRoleImpactUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let getMemberImpact: GetUserRoleImpactUseCase

  async function shippedRole(key: string) {
    return database.repository('iam_role').findFirstOrThrow(
      {
        ...SYSTEM,
        where: (fields, { eq }) => eq(fields.key, key),
      },
      () => new Error(`no shipped role ${key}`),
    )
  }

  async function person(email: string) {
    return database.repository('iam_user').insert(
      {
        ...mockUserContacts(email),
        name: email.split('@')[0] ?? email,
      },
      SYSTEM,
    )
  }

  async function holding(role: Pick<Role, 'audience' | 'role_id'>, email: string) {
    const user = await person(email)

    return database.repository('iam_user_role').insert(
      {
        audience: role.audience,
        role_id: role.role_id,
        user_id: user.user_id,
      },
      SYSTEM,
    )
  }

  async function session(
    userId: PrefixedId<'usr'>,
    overrides: {
      client?: 'backoffice' | 'customer'
      expires_at?: Date
      last_used_at?: Date
      status?: 'active' | 'revoked'
    } = {},
  ) {
    const revoked = overrides.status === 'revoked'

    return database.repository('iam_session').insert(
      {
        client: overrides.client ?? 'backoffice',
        device: 'Chrome',
        expires_at: overrides.expires_at ?? FAR_FUTURE,
        last_used_at:
          overrides.last_used_at ?? new Date('2026-09-01T00:00:00.000Z'),
        method: '__SESSION_METHOD__',
        refresh_token_hash: `hash-${Math.random()}`,
        revoke_reason: revoked ? 'sign_out' : null,
        revoked_at: revoked ? new Date('2026-09-01T00:00:00.000Z') : null,
        status: overrides.status ?? 'active',
        user_id: userId,
      },
      SYSTEM,
    )
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    getMemberImpact = database.get(GetUserRoleImpactUseCase)
  })

  databaseTest('counts only the member’s live sessions on the backoffice, most recent first, and blocks the last operator', async () => {
    const held = await holding(await shippedRole('operator'), 'ana@acme.test')
    const older = await session(held.user_id)
    const newer = await session(held.user_id, {
      last_used_at: new Date('2026-09-05T00:00:00.000Z'),
    })
    await session(held.user_id, {
      status: 'revoked',
    })
    await session(held.user_id, {
      expires_at: new Date('2020-01-01T00:00:00.000Z'),
    })
    await session(held.user_id, {
      client: 'customer',
    })

    const impact = await getMemberImpact.execute(
      {
        action: 'delete',
        actor: {
          permissions: PLATFORM_PERMISSION_KEYS,
          user_id: held.user_id,
        },
        user_role_id: held.user_role_id,
      },
      SYSTEM,
    )

    expect(impact.blocking).toEqual([
      {
        code: iamExceptions.lastOperator.code,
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

  databaseTest('answers not found for the role of a customer', async () => {
    const customer = await holding(await shippedRole('customer'), 'ana@acme.test')

    await expect(
      getMemberImpact.execute(
        {
          action: 'delete',
          actor: LEAD,
          user_role_id: customer.user_role_id,
        },
        SYSTEM,
      ),
    ).rejects.toThrow(iamExceptions.memberNotFound)
  })
})
