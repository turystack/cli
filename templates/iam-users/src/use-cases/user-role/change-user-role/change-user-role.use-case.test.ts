import type { PrefixedId } from '@turystack/fields'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { trackEntity } from '@turystack/entity'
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
  type UserRole,
  UserRoleChanged,
} from '@/entities/user-role/index.js'
import { ChangeUserRoleUseCase } from '@/use-cases/user-role/change-user-role/index.js'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}

const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const USER_ROLE_ID: PrefixedId<'uro'> = 'uro_00UTbSdqC02wF1qAH06PRpRo'
const ANA: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'
const OPERATOR_ROLE_ID: PrefixedId<'rol'> = 'rol_00UTbRnXx02ycDK28bqmNXUm'
const SUPPORT_ROLE_ID: PrefixedId<'rol'> = 'rol_00UTbRnXx02ycDK28bqmNXUn'
const SAVED_AT = new Date('2026-09-02T08:00:00.001Z')
const READ_KEYS = PLATFORM_PERMISSION_KEYS.filter((key) => key.endsWith('.read'))

const LEAD: Actor = {
  permissions: PLATFORM_PERMISSION_KEYS,
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7Ob',
}

const supportRole = {
  key: 'suporte',
  keys: READ_KEYS,
  role_id: SUPPORT_ROLE_ID,
}
const operatorRole = {
  key: 'operator',
  keys: PLATFORM_PERMISSION_KEYS,
  role_id: OPERATOR_ROLE_ID,
}

function withRelations(
  role: {
    key: string
    keys: readonly string[]
    role_id: PrefixedId<'rol'>
  },
  holders: number,
) {
  return Object.assign(
    trackEntity(
      mockUserRole({
        role_id: role.role_id,
      }),
    ),
    {
      role: {
        key: role.key,
        name: role.key,
        role_id: role.role_id,
        role_permissions: role.keys.map((key) => ({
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
    },
  )
}

function changeUserRole(holders: number) {
  const findByIdOrThrow = vi.fn().mockResolvedValue(withRelations(supportRole, 1))
  const findFirstOrThrow = vi.fn().mockResolvedValue(withRelations(operatorRole, holders))
  const userRoleRepository = fakeRepository<'iam_user_role'>({
    findByIdOrThrow,
    findFirstOrThrow,
    findMany: [],
    update: vi.fn(async (held: UserRole) => {
      held.updated_at = SAVED_AT

      return trackEntity(held)
    }),
  })

  return {
    changeUserRole: new ChangeUserRoleUseCase(userRoleRepository, publisherService),
    findByIdOrThrow,
    findFirstOrThrow,
    userRoleRepository,
  }
}

describe('ChangeUserRoleUseCase', () => {
  beforeEach(() => {
    vi.mocked(publisherService.publish).mockClear()
  })

  it('locks the team before reading who else is an operator', async () => {
    const { changeUserRole: change, userRoleRepository } = changeUserRole(2)

    await change.execute(
      {
        actor: LEAD,
        role: supportRole,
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

  it('moves one of several operators to another role, and answers the member as they now stand', async () => {
    const {
      changeUserRole: change,
      findByIdOrThrow,
      findFirstOrThrow,
      userRoleRepository,
    } = changeUserRole(2)

    const member = await change.execute(
      {
        actor: LEAD,
        role: supportRole,
        user_role_id: USER_ROLE_ID,
      },
      SYSTEM,
    )

    const [found, notFound] = findFirstOrThrow.mock.calls[0] ?? []
    const [rereadId, rereadNotFound, reread] = findByIdOrThrow.mock.calls[0] ?? []

    expect(vi.mocked(userRoleRepository.update).mock.calls[0]?.[0]).toMatchObject({
      role_id: SUPPORT_ROLE_ID,
      user_role_id: USER_ROLE_ID,
    })
    expect(member.role).toEqual({
      key: 'suporte',
      name: 'suporte',
      role_id: SUPPORT_ROLE_ID,
    })
    expect(readQuery(found).where).toEqual({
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
    expect(found.with).toBe(MEMBER_RELATIONS)
    expect(rereadId).toBe(USER_ROLE_ID)
    expect(reread.with).toBe(MEMBER_RELATIONS)
    expect(notFound()).toBeInstanceOf(iamExceptions.memberNotFound)
    expect(rereadNotFound()).toBeInstanceOf(iamExceptions.memberNotFound)
    expect(publisherService.publish).toHaveBeenCalledWith(
      UserRoleChanged,
      expect.objectContaining({
        changes: {
          role_id: {
            after: SUPPORT_ROLE_ID,
            before: OPERATOR_ROLE_ID,
          },
        },
        identifier: 'uro_00UTbSdqC02wF1qAH06PRpRo#2026-09-02T08:00:00.001Z',
      }),
    )
  })

  it('refuses to move the last operator off the operator role, and writes nothing', async () => {
    const { changeUserRole: change, userRoleRepository } = changeUserRole(1)

    await expect(
      change.execute(
        {
          actor: LEAD,
          role: supportRole,
          user_role_id: USER_ROLE_ID,
        },
        SYSTEM,
      ),
    ).rejects.toThrow(iamExceptions.lastOperator)
    expect(userRoleRepository.update).not.toHaveBeenCalled()
  })

  it('lets the last operator keep the operator role, writing, rereading and publishing nothing', async () => {
    const {
      changeUserRole: change,
      findByIdOrThrow,
      findFirstOrThrow,
      userRoleRepository,
    } = changeUserRole(1)

    const member = await change.execute(
      {
        actor: LEAD,
        role: operatorRole,
        user_role_id: USER_ROLE_ID,
      },
      SYSTEM,
    )

    expect(member.role.key).toBe('operator')
    expect(findFirstOrThrow).toHaveBeenCalledTimes(1)
    expect(findByIdOrThrow).not.toHaveBeenCalled()
    expect(userRoleRepository.update).not.toHaveBeenCalled()
    expect(publisherService.publish).not.toHaveBeenCalled()
  })

  it('refuses a member whose role grants more than the actor holds', async () => {
    const { changeUserRole: change, userRoleRepository } = changeUserRole(2)

    await expect(
      change.execute(
        {
          actor: {
            permissions: READ_KEYS,
            user_id: LEAD.user_id,
          },
          role: supportRole,
          user_role_id: USER_ROLE_ID,
        },
        SYSTEM,
      ),
    ).rejects.toThrow(iamExceptions.roleAboveYours)
    expect(userRoleRepository.update).not.toHaveBeenCalled()
  })

  it('refuses a new role granting more than the actor holds, even on themselves', async () => {
    const { changeUserRole: change, userRoleRepository } = changeUserRole(2)

    await expect(
      change.execute(
        {
          actor: {
            permissions: [
              PERMISSION.backoffice.member.change_role,
            ],
            user_id: ANA,
          },
          role: operatorRole,
          user_role_id: USER_ROLE_ID,
        },
        SYSTEM,
      ),
    ).rejects.toThrow(iamExceptions.roleAboveYours)
    expect(userRoleRepository.update).not.toHaveBeenCalled()
  })
})

describe('ChangeUserRoleUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ChangeUserRoleUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let changeUserRole: ChangeUserRoleUseCase

  async function shippedRole(key: string) {
    return database.repository('iam_role').findFirstOrThrow(
      {
        ...SYSTEM,
        where: (fields, { eq }) => eq(fields.key, key),
      },
      () => new Error(`no shipped role ${key}`),
    )
  }

  async function storedSupportRole() {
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

  async function roleHeldBy(userRoleId: PrefixedId<'uro'>) {
    const held = await database
      .repository('iam_user_role')
      .findByIdOrThrow(userRoleId, () => new Error('no role held'), SYSTEM)

    return held.role_id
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
    changeUserRole = database.get(ChangeUserRoleUseCase)
  })

  databaseTest('refuses to move the last operator off the operator role, and the stored role stays', async () => {
    const ana = await holding(await shippedRole('operator'), 'ana@acme.test')
    const support = await storedSupportRole()

    await expect(
      changeUserRole.execute(
        {
          actor: {
            permissions: PLATFORM_PERMISSION_KEYS,
            user_id: ana.user_id,
          },
          role: {
            key: support.key,
            keys: [],
            role_id: support.role_id,
          },
          user_role_id: ana.user_role_id,
        },
        SYSTEM,
      ),
    ).rejects.toThrow(iamExceptions.lastOperator)
    expect(await roleHeldBy(ana.user_role_id)).toBe(ana.role_id)
  })

  databaseTest(
    'moves one of two operators, holding the team locked from its operator count until it commits',
    {
      meta: {
        committed: true,
      },
    },
    async () => {
      const operator = await shippedRole('operator')
      const ana = await holding(operator, 'ana@acme.test')
      const bia = await holding(operator, 'bia@acme.test')
      const support = await storedSupportRole()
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

      const changed = await changeUserRole.execute(
        {
          actor: {
            permissions: PLATFORM_PERMISSION_KEYS,
            user_id: bia.user_id,
          },
          role: {
            key: support.key,
            keys: [],
            role_id: support.role_id,
          },
          user_role_id: ana.user_role_id,
        },
        SYSTEM,
      )
      spy.mockRestore()
      await attempt

      expect(duringRead).toBe('waiting')
      expect(changed.role).toMatchObject({
        key: 'suporte',
        role_id: support.role_id,
      })
      expect(await roleHeldBy(ana.user_role_id)).toBe(support.role_id)
    },
  )
})
