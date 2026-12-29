import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import type { Actor } from '@/support/iam.authority.js'
import { RemoveMemberOrchestrator } from '@/orchestrators/user-role/remove-member/index.js'
import { DeleteUserRoleUseCase } from '@/use-cases/user-role/delete-user-role/index.js'
import { RevokeSessionsUseCase } from '@/use-cases/session/revoke-sessions/index.js'
import { ContextModule } from '@turystack/nestjs-context'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { SeedIam } from '@/support/iam.seed.js'
import { iamTables } from '@/database.tables.js'
import { PLATFORM_PERMISSION_KEYS, type Role } from '@/entities/role/index.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}

const actor: Actor = {
  permissions: [],
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7Ob',
}

describe('RemoveMemberOrchestrator', () => {
  it('removes the member, and ends their sessions on the backoffice alone', async () => {
    const deleteUserRole = {
      execute: vi.fn().mockResolvedValue({
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7M9',
      }),
    }
    const revokeSessions = {
      execute: vi.fn().mockResolvedValue({
        revoked: 1,
      }),
    }
    const removeMember = new RemoveMemberOrchestrator(
      deleteUserRole as unknown as DeleteUserRoleUseCase,
      revokeSessions as unknown as RevokeSessionsUseCase,
    )
    const input: Parameters<RemoveMemberOrchestrator['execute']>[0] = {
      actor,
      user_role_id: 'uro_00UTbSdqC02wF1qAH06PRpRo',
    }

    await expect(removeMember.execute(input, SYSTEM)).resolves.toMatchObject({
      user_id: 'usr_00UTbTGAj02vptbQdLyYx7M9',
    })

    expect(deleteUserRole.execute).toHaveBeenCalledWith(input, SYSTEM)
    expect(revokeSessions.execute).toHaveBeenCalledWith({
      client: 'backoffice',
      reason: 'signed_out_elsewhere',
      user_id: 'usr_00UTbTGAj02vptbQdLyYx7M9',
    }, SYSTEM)
  })
})

describe('RemoveMemberOrchestrator, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      RemoveMemberOrchestrator,
      DeleteUserRoleUseCase,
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
    return database.repository('iam_role').findFirstOrThrow(
      {
        ...SYSTEM,
        where: (fields, { eq }) => eq(fields.key, key),
      },
      () => new Error(`no shipped role ${key}`),
    )
  }

  async function writtenRole(name: string) {
    return database.repository('iam_role').insert({
      audience: 'platform',
      key: name.toLowerCase(),
      name,
    }, SYSTEM)
  }

  async function holding(role: Pick<Role, 'audience' | 'role_id'>, name: string) {
    const user = await database.repository('iam_user').insert({
      ...mockUserContacts(`${name.toLowerCase()}@acme.test`),
      name,
    }, SYSTEM)

    return database.repository('iam_user_role').insert({
      audience: role.audience,
      role_id: role.role_id,
      user_id: user.user_id,
    }, SYSTEM)
  }

  async function team() {
    return database.repository('iam_user_role').findMany({
      ...SYSTEM,
      where: (fields, { eq }) => eq(fields.audience, 'platform'),
    })
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    removeMember = database.get(RemoveMemberOrchestrator)
  })

  databaseTest('removes one of two operators, then refuses the one left, counting the removed one out', async () => {
    const operator = await shippedRole('operator')
    const first = await holding(operator, 'Ana')
    const second = await holding(operator, 'Bia')

    await removeMember.execute({
      actor: {
        permissions: PLATFORM_PERMISSION_KEYS,
        user_id: second.user_id,
      },
      user_role_id: first.user_role_id,
    }, SYSTEM)

    await expect(
      removeMember.execute({
        actor: {
          permissions: PLATFORM_PERMISSION_KEYS,
          user_id: second.user_id,
        },
        user_role_id: second.user_role_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.lastOperator)
    expect(
      (await team()).map((held) => held.user_role_id),
    ).toEqual([
      second.user_role_id,
    ])
  })

  databaseTest(
    'lets only one of two operators removing each other at once go through',
    {
      meta: {
        committed: true,
      },
    },
    async () => {
    const operator = await shippedRole('operator')
    const first = await holding(operator, 'Ana')
    const second = await holding(operator, 'Bia')
    const userRoleRepository = database.repository('iam_user_role')
    const read =
      userRoleRepository.findFirstOrThrow.bind(userRoleRepository)
    const lock = userRoleRepository.findMany.bind(userRoleRepository)
    let locks = 0
    let reads = 0
    let release: () => void = () => undefined
    const bothUnderway = new Promise<void>((resolve) => {
      release = resolve
    })
    // The first removal holds its read until the second is underway — at the
    // lock, or past it at its own read without one — so without the lock both
    // count two operators and both remove.
    const settle = () => {
      const underway = locks >= 2 || reads >= 2

      if (underway) {
        release()
      }
    }
    const lockSpy = vi
      .spyOn(userRoleRepository, 'findMany')
      .mockImplementation((...argumentsOfLock) => {
        const [read] = argumentsOfLock

        if (read?.lock === 'update') {
          locks += 1
          settle()
        }

        return lock(...argumentsOfLock)
      })
    const spy = vi
      .spyOn(userRoleRepository, 'findFirstOrThrow')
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
          permissions: PLATFORM_PERMISSION_KEYS,
          user_id: first.user_id,
        },
        user_role_id: second.user_role_id,
      }, SYSTEM),
      removeMember.execute({
        actor: {
          permissions: PLATFORM_PERMISSION_KEYS,
          user_id: second.user_id,
        },
        user_role_id: first.user_role_id,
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
    expect(refused[0]).toBeInstanceOf(iamExceptions.lastOperator)
    expect(await team()).toHaveLength(1)
  })

  databaseTest('ends the removed member’s sessions on the backoffice, and leaves their others and everybody else’s', async () => {
    const operator = await holding(await shippedRole('operator'), 'Ana')
    const member = await holding(await writtenRole('Suporte'), 'Bia')
    const sessionRepository = database.repository('iam_session')

    async function open(userId: PrefixedId<'usr'>, client: 'backoffice' | 'customer') {
      const session = await sessionRepository.insert({
        client,
        expires_at: new Date('2100-01-01T00:00:00.000Z'),
        last_used_at: new Date('2026-09-07T09:41:00.000Z'),
        method: '__SESSION_METHOD__',
        refresh_token_hash: `${userId}-${client}`,
        status: 'active',
        user_id: userId,
      }, SYSTEM)

      return session.session_id
    }

    const ended = await open(member.user_id, 'backoffice')
    const onTheProduct = await open(member.user_id, 'customer')
    const operators = await open(operator.user_id, 'backoffice')

    await removeMember.execute({
      actor: {
        permissions: PLATFORM_PERMISSION_KEYS,
        user_id: operator.user_id,
      },
      user_role_id: member.user_role_id,
    }, {
      reader: {
        kind: 'operator',
      },
    })

    const statuses = new Map(
      (await sessionRepository.findMany(SYSTEM)).map((session) => [
        session.session_id,
        session.status,
      ]),
    )

    expect(statuses.get(ended)).toBe('revoked')
    expect(statuses.get(onTheProduct)).toBe('active')
    expect(statuses.get(operators)).toBe('active')
  })

  databaseTest('refuses a removal whose actor lacks keys the member’s role grants', async () => {
    const operator = await holding(await shippedRole('operator'), 'Ana')
    const member = await holding(await writtenRole('Suporte'), 'Bia')

    await expect(
      removeMember.execute({
        actor: {
          permissions: PLATFORM_PERMISSION_KEYS.filter(
            (key) => key !== 'backoffice:role.create',
          ),
          user_id: member.user_id,
        },
        user_role_id: operator.user_role_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleAboveYours)
    expect(await team()).toHaveLength(2)
  })
})
