import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { ChangeMemberRoleOrchestrator } from '@/orchestrators/user-role/change-member-role/index.js'
import { ChangeUserRoleUseCase } from '@/use-cases/user-role/change-user-role/index.js'
import { GetAssignableRoleUseCase } from '@/use-cases/role/get-assignable-role/index.js'
import { ContextModule } from '@turystack/nestjs-context'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { SeedIam } from '@/support/iam.seed.js'
import { iamTables } from '@/database.tables.js'
import { PLATFORM_PERMISSION_KEYS, type Role } from '@/entities/role/index.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}

const USER_ROLE_ID: PrefixedId<'uro'> = 'uro_00UTbSdqC02wF1qAH06PRpRo'
const ROLE_ID: PrefixedId<'rol'> = 'rol_00UTbRnXx02ycDK28bqmNXUn'

const actor: Actor = {
  permissions: [],
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7Ob',
}
const role = {
  key: 'suporte',
  keys: [],
  name: 'Suporte',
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
  const changeUserRole = {
    execute: vi.fn(async () => {
      order.push('update')

      return {
        user_role_id: USER_ROLE_ID,
      }
    }),
  }

  return {
    changeMemberRole: new ChangeMemberRoleOrchestrator(
      getAssignableRole as unknown as GetAssignableRoleUseCase,
      changeUserRole as unknown as ChangeUserRoleUseCase,
    ),
    getAssignableRole,
    order,
    changeUserRole,
  }
}

describe('ChangeMemberRoleOrchestrator', () => {
  it('reads the role as one the team may be given, then moves the member onto it', async () => {
    const {
      changeMemberRole: change,
      getAssignableRole,
      order,
      changeUserRole,
    } = changeMemberRole()

    await expect(
      change.execute({
        actor,
        user_role_id: USER_ROLE_ID,
        role_id: ROLE_ID,
      }, SYSTEM),
    ).resolves.toEqual({
      user_role_id: USER_ROLE_ID,
    })
    expect(order).toEqual([
      'role',
      'update',
    ])
    expect(getAssignableRole.execute).toHaveBeenCalledWith({
      role_id: ROLE_ID,
    }, SYSTEM)
    expect(changeUserRole.execute).toHaveBeenCalledWith({
      actor,
      user_role_id: USER_ROLE_ID,
      role,
    }, SYSTEM)
  })

  it('moves nobody when the role is not one of the team’s', async () => {
    const { changeMemberRole: change, changeUserRole } = changeMemberRole(
      vi.fn().mockRejectedValue(new iamExceptions.outOfScope()),
    )

    await expect(
      change.execute({
        actor,
        user_role_id: USER_ROLE_ID,
        role_id: ROLE_ID,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.outOfScope)
    expect(changeUserRole.execute).not.toHaveBeenCalled()
  })
})

describe('ChangeMemberRoleOrchestrator, on the database', () => {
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
      ChangeUserRoleUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let changeMemberRole: ChangeMemberRoleOrchestrator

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

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    changeMemberRole = database.get(ChangeMemberRoleOrchestrator)
  })

  databaseTest('steps one of two operators down, then refuses the one left, and keeps the role stored', async () => {
    const operator = await shippedRole('operator')
    const first = await holding(operator, 'Ana')
    const second = await holding(operator, 'Bia')
    const member = (await writtenRole('Suporte')).role_id
    const actor: Actor = {
      permissions: PLATFORM_PERMISSION_KEYS,
      user_id: second.user_id,
    }

    const changed = await changeMemberRole.execute({
      actor,
      user_role_id: first.user_role_id,
      role_id: member,
    }, SYSTEM)

    await expect(
      changeMemberRole.execute({
        actor,
        user_role_id: second.user_role_id,
        role_id: member,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.lastOperator)

    const stored = await database.repository('iam_user_role').findById(
      second.user_role_id, SYSTEM,
    )

    expect(changed.role).toEqual({
      key: 'suporte',
      name: 'Suporte',
      role_id: member,
    })
    expect(changed.can.delete).toMatchObject({
      allowed: true,
    })
    expect(stored?.role_id).toBe(operator.role_id)
  })

  databaseTest(
    'lets only one of two operators stepping each other down at once go through',
    {
      meta: {
        committed: true,
      },
    },
    async () => {
    const operator = await shippedRole('operator')
    const first = await holding(operator, 'Ana')
    const second = await holding(operator, 'Bia')
    const member = (await writtenRole('Suporte')).role_id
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
    // The first change holds its read until the second is underway — at the
    // lock, or past it at its own read without one — so without the lock both
    // count two operators and both step down.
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
      changeMemberRole.execute({
        actor: {
          permissions: PLATFORM_PERMISSION_KEYS,
          user_id: first.user_id,
        },
        user_role_id: second.user_role_id,
        role_id: member,
      }, SYSTEM),
      changeMemberRole.execute({
        actor: {
          permissions: PLATFORM_PERMISSION_KEYS,
          user_id: second.user_id,
        },
        user_role_id: first.user_role_id,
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

    const operators = await database.repository('iam_user_role').findMany({ ...SYSTEM,
      where: (fields, { eq }) => eq(fields.role_id, operator.role_id),
    })

    expect(refused).toHaveLength(1)
    expect(refused[0]).toBeInstanceOf(iamExceptions.lastOperator)
    expect(operators).toHaveLength(1)
  })

  databaseTest('refuses the role of the customers, moving nobody', async () => {
    const operator = await holding(await shippedRole('operator'), 'Ana')
    const member = await holding(await writtenRole('Suporte'), 'Bia')
    const customer = await shippedRole('customer')

    await expect(
      changeMemberRole.execute({
        actor: {
          permissions: PLATFORM_PERMISSION_KEYS,
          user_id: operator.user_id,
        },
        role_id: customer.role_id,
        user_role_id: member.user_role_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.outOfScope)
  })
})
