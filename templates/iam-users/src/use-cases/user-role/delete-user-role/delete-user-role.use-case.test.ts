import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'

import { ContextModule, systemReader } from '@turystack/nestjs-context'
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
import { PERMISSION } from '@/entities/permission/index.js'
import { PLATFORM_PERMISSION_KEYS, type Role } from '@/entities/role/index.js'
import {
  MEMBER_RELATIONS,
  mockUserRole,
  UserRoleDeleted,
} from '@/entities/user-role/index.js'
import { DeleteUserRoleUseCase } from '@/use-cases/user-role/delete-user-role/index.js'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}

const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const USER_ROLE_ID: PrefixedId<'uro'> = 'uro_00UTbSdqC02wF1qAH06PRpRo'
const ANA: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'

const LEAD: Actor = {
  permissions: PLATFORM_PERMISSION_KEYS,
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7Ob',
}

function operatorWithRelations(holders: number) {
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
      user_id: ANA,
    },
  })
}

function deleteUserRole(holders: number) {
  const userRoleRepository = fakeRepository<'iam_user_role'>({
    findFirstOrThrow: operatorWithRelations(holders),
    findMany: [],
    softDeleteById: operatorWithRelations(holders),
  })

  return {
    deleteUserRole: new DeleteUserRoleUseCase(userRoleRepository, publisherService),
    userRoleRepository,
  }
}

describe('DeleteUserRoleUseCase', () => {
  it('locks the team before reading who else is an operator', async () => {
    const { deleteUserRole: remove, userRoleRepository } = deleteUserRole(2)

    await remove.execute(
      {
        actor: LEAD,
        user_role_id: USER_ROLE_ID,
      },
      SYSTEM,
    )

    const [lock] = vi.mocked(userRoleRepository.findMany).mock.calls[0] ?? []
    const lockedAt = vi.mocked(userRoleRepository.findMany).mock
      .invocationCallOrder[0]
    const readAt = vi.mocked(userRoleRepository.findFirstOrThrow).mock
      .invocationCallOrder[0]

    expect(lock?.lock).toBe('update')
    expect(readQuery(lock).where).toEqual({
      eq: [
        'audience',
        'platform',
      ],
    })
    expect(lockedAt).toBeLessThan(readAt ?? 0)
  })

  it('soft deletes one of several operators', async () => {
    const { deleteUserRole: remove, userRoleRepository } = deleteUserRole(2)

    await remove.execute(
      {
        actor: LEAD,
        user_role_id: USER_ROLE_ID,
      },
      SYSTEM,
    )

    const [query, notFound] =
      vi.mocked(userRoleRepository.findFirstOrThrow).mock.calls[0] ?? []

    expect(userRoleRepository.softDeleteById).toHaveBeenCalledWith(
      USER_ROLE_ID,
      SYSTEM,
    )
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
    expect(query?.with).toBe(MEMBER_RELATIONS)
    expect((notFound as () => Error)()).toBeInstanceOf(
      iamExceptions.memberNotFound,
    )
    expect(publisherService.publish).toHaveBeenCalledWith(
      UserRoleDeleted,
      expect.objectContaining({
        identifier: 'uro_00UTbSdqC02wF1qAH06PRpRo#2026-09-01T14:25:40.000Z',
      }),
    )
  })

  it('refuses to remove the last operator, even on their own, and deletes nothing', async () => {
    const { deleteUserRole: remove, userRoleRepository } = deleteUserRole(1)

    await expect(
      remove.execute(
        {
          actor: {
            permissions: [],
            user_id: ANA,
          },
          user_role_id: USER_ROLE_ID,
        },
        SYSTEM,
      ),
    ).rejects.toThrow(iamExceptions.lastOperator)
    expect(userRoleRepository.softDeleteById).not.toHaveBeenCalled()
  })

  it('refuses a member whose role grants more than the actor holds', async () => {
    const { deleteUserRole: remove, userRoleRepository } = deleteUserRole(2)

    await expect(
      remove.execute(
        {
          actor: {
            permissions: [
              PERMISSION.backoffice.member.remove,
            ],
            user_id: LEAD.user_id,
          },
          user_role_id: USER_ROLE_ID,
        },
        SYSTEM,
      ),
    ).rejects.toThrow(iamExceptions.roleAboveYours)
    expect(userRoleRepository.softDeleteById).not.toHaveBeenCalled()
  })
})

describe('DeleteUserRoleUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      DeleteUserRoleUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let deleteUserRole: DeleteUserRoleUseCase

  async function shippedRole(key: string) {
    return database.repository('iam_role').findFirstOrThrow(
      {
        ...SYSTEM,
        where: (fields, { eq }) => eq(fields.key, key),
      },
      () => new Error(`no shipped role ${key}`),
    )
  }

  async function supportRole() {
    return database.repository('iam_role').insert(
      {
        audience: 'platform',
        key: 'suporte',
        name: 'Suporte',
      },
      SYSTEM,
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

  async function team() {
    return database.repository('iam_user_role').findMany({
      ...SYSTEM,
      where: (fields, { eq }) => eq(fields.audience, 'platform'),
    })
  }

  function lockFromAnotherTransaction() {
    return outsideTransaction(() =>
      rolledBackTransaction(async () => {
        await database.repository('iam_user_role').findMany({
          ...SYSTEM,
          lock: 'update',
          where: (fields, { eq }) => eq(fields.audience, 'platform'),
        })
      }),
    )
  }

  async function waitingOnALock() {
    const [activity] = await outsideTransaction(() =>
      database
        .repository('iam_user_role')
        .raw(
          sql`select count(*)::int as waiting from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`,
          {
            unscoped: true,
          },
        ),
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
    deleteUserRole = database.get(DeleteUserRoleUseCase)
  })

  databaseTest('refuses to remove the last operator, and they stay on the team', async () => {
    const ana = await holding(await shippedRole('operator'), 'ana@acme.test')
    await holding(await supportRole(), 'bia@acme.test')

    await expect(
      deleteUserRole.execute(
        {
          actor: {
            permissions: PLATFORM_PERMISSION_KEYS,
            user_id: ana.user_id,
          },
          user_role_id: ana.user_role_id,
        },
        SYSTEM,
      ),
    ).rejects.toThrow(iamExceptions.lastOperator)
    expect(await team()).toHaveLength(2)
  })

  databaseTest('removes one of two operators, and never finds a customer', async () => {
    const operator = await shippedRole('operator')
    const ana = await holding(operator, 'ana@acme.test')
    const bia = await holding(operator, 'bia@acme.test')
    const customer = await holding(await shippedRole('customer'), 'caio@acme.test')
    const actor = {
      permissions: PLATFORM_PERMISSION_KEYS,
      user_id: bia.user_id,
    }

    await deleteUserRole.execute(
      {
        actor,
        user_role_id: ana.user_role_id,
      },
      SYSTEM,
    )

    expect((await team()).map((held) => held.user_role_id)).toEqual([
      bia.user_role_id,
    ])
    await expect(
      deleteUserRole.execute(
        {
          actor,
          user_role_id: customer.user_role_id,
        },
        SYSTEM,
      ),
    ).rejects.toThrow(iamExceptions.memberNotFound)
  })

  databaseTest(
    'holds the team locked from its operator count until it commits',
    {
      meta: {
        committed: true,
      },
    },
    async () => {
      const operator = await shippedRole('operator')
      const ana = await holding(operator, 'ana@acme.test')
      const bia = await holding(operator, 'bia@acme.test')
      const userRoleRepository = database.repository('iam_user_role')
      const read = userRoleRepository.findFirstOrThrow.bind(userRoleRepository)
      let duringRead: 'taken' | 'waiting' | undefined
      let attempt: Promise<void> | undefined

      expect(await blockedOrSettled(lockFromAnotherTransaction())).toBe('taken')

      const spy = vi
        .spyOn(userRoleRepository, 'findFirstOrThrow')
        .mockImplementation(async (...argumentsOfRead) => {
          attempt ??= lockFromAnotherTransaction()
          duringRead ??= await blockedOrSettled(attempt)

          return read(...argumentsOfRead)
        })

      await deleteUserRole.execute(
        {
          actor: {
            permissions: PLATFORM_PERMISSION_KEYS,
            user_id: bia.user_id,
          },
          user_role_id: ana.user_role_id,
        },
        SYSTEM,
      )
      spy.mockRestore()
      await attempt

      expect(duringRead).toBe('waiting')
      expect(await team()).toHaveLength(1)
    },
  )
})
