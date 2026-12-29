import { describe, expect, it, vi } from 'vitest'

import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'

import { iamExceptions } from '@/support/iam.exceptions.js'
import { SeedIam } from '@/support/iam.seed.js'

import { iamTables } from '@/database.tables.js'
import { mockUserRole, UserRoleCreated } from '@/entities/user-role/index.js'
import { CreateUserRoleUseCase } from '@/use-cases/user-role/create-user-role/index.js'
import type { CreateUserRoleInput } from '@/use-cases/user-role/create-user-role/create-user-role.types.js'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}

const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const input: CreateUserRoleInput = {
  role: {
    audience: 'platform',
    role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
  },
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

function createUserRole(holds: boolean) {
  const userRoleRepository = fakeRepository<'iam_user_role'>({
    exists: holds,
    insert: mockUserRole(),
  })

  return {
    createUserRole: new CreateUserRoleUseCase(userRoleRepository, publisherService),
    userRoleRepository,
  }
}

describe('CreateUserRoleUseCase', () => {
  it('gives the person the role, on the role’s own side of the product', async () => {
    const { createUserRole: create, userRoleRepository } = createUserRole(false)

    const created = await create.execute(input, SYSTEM)

    expect(created).toEqual(mockUserRole())
    expect(userRoleRepository.insert).toHaveBeenCalledWith(
      {
        audience: 'platform',
        role_id: input.role.role_id,
        user_id: input.user_id,
      },
      SYSTEM,
    )
    expect(
      readQuery(vi.mocked(userRoleRepository.exists).mock.calls[0]?.[0]).where,
    ).toEqual({
      and: [
        {
          eq: [
            'user_id',
            input.user_id,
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
    expect(publisherService.publish).toHaveBeenCalledWith(
      UserRoleCreated,
      expect.objectContaining({
        user_role_id: 'uro_00UTbSdqC02wF1qAH06PRpRo',
      }),
    )
  })

  it('refuses a person who already holds a role there, and writes nothing', async () => {
    const { createUserRole: create, userRoleRepository } = createUserRole(true)

    await expect(create.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.alreadyMember,
    )
    expect(userRoleRepository.insert).not.toHaveBeenCalled()
  })
})

describe('CreateUserRoleUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      CreateUserRoleUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let createUserRole: CreateUserRoleUseCase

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

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    createUserRole = database.get(CreateUserRoleUseCase)
  })

  databaseTest('lets one person be a customer and of the team, with one role on each side', async () => {
    const ana = await person('ana@acme.test')
    const customer = await shippedRole('customer')
    const operator = await shippedRole('operator')

    await createUserRole.execute(
      {
        role: customer,
        user_id: ana.user_id,
      },
      SYSTEM,
    )
    await createUserRole.execute(
      {
        role: operator,
        user_id: ana.user_id,
      },
      SYSTEM,
    )

    await expect(
      createUserRole.execute(
        {
          role: operator,
          user_id: ana.user_id,
        },
        SYSTEM,
      ),
    ).rejects.toThrow(iamExceptions.alreadyMember)

    const held = await database.repository('iam_user_role').findMany({
      ...SYSTEM,
      where: (fields, { eq }) => eq(fields.user_id, ana.user_id),
    })

    expect(held.map(({ audience }) => audience).sort()).toEqual([
      'customer',
      'platform',
    ])
  })
})
