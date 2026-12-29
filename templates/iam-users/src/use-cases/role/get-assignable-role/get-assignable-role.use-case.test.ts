import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { SeedIam } from '@/support/iam.seed.js'

import { fakeRepository } from '@turystack/nestjs-database/testing'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockRole, type Role } from '@/entities/role/index.js'
import { GetAssignableRoleUseCase } from '@/use-cases/role/get-assignable-role/index.js'

const SYSTEM = {
  reader: systemReader(),
}

function withGrants(role: Role, keys: string[]) {
  return Object.assign(role, {
    role_permissions: keys.map((key) => ({
      permission: {
        key,
      },
    })),
  })
}

function getAssignableRole(findByIdOrThrow: unknown) {
  const roleRepository = fakeRepository<'iam_role'>({
    findByIdOrThrow,
  })

  return {
    getAssignableRole: new GetAssignableRoleUseCase(roleRepository),
    roleRepository,
  }
}

describe('GetAssignableRoleUseCase', () => {
  it('answers a role of the team with the keys it grants', async () => {
    const { getAssignableRole: get, roleRepository } = getAssignableRole(
      withGrants(
        mockRole({
          key: 'operator',
          name: 'Operator',
        }),
        [
          'backoffice:member.read',
          'backoffice:profile.read',
        ],
      ),
    )

    await expect(
      get.execute({
        role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
      }, SYSTEM),
    ).resolves.toEqual({
      key: 'operator',
      keys: [
        'backoffice:member.read',
        'backoffice:profile.read',
      ],
      name: 'Operator',
      role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
    })

    const [id] =
      vi.mocked(roleRepository.findByIdOrThrow).mock.calls[0] ?? []

    expect(id).toBe('rol_00UTbRnXx02ycDK28bqmNXUm')
  })

  it('refuses the role of the customers as out of scope', async () => {
    const customer = mockRole({
      audience: 'customer',
      key: 'customer',
    })
    const { getAssignableRole: get } = getAssignableRole(withGrants(customer, []))

    await expect(
      get.execute({
        role_id: customer.role_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.outOfScope)
  })

  it('refuses a role that does not exist', async () => {
    const { getAssignableRole: get } = getAssignableRole(
      vi.fn(async (_query: unknown, refusal: () => Error) => {
        throw refusal()
      }),
    )

    await expect(
      get.execute({
        role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleUnavailable)
  })
})

describe('GetAssignableRoleUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      GetAssignableRoleUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let getAssignableRole: GetAssignableRoleUseCase

  async function shippedRole(key: string) {
    const role = await database.repository('iam_role').findFirstOrThrow(
      { ...SYSTEM,
        where: (fields, { eq }) =>
          eq(fields.key, key),
      },
      () => new Error(`no shipped role ${key}`),
    )

    return role.role_id
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    getAssignableRole = database.get(GetAssignableRoleUseCase)
  })

  databaseTest('reads a shipped role with the keys its grants name', async () => {
    const roleId = await shippedRole('operator')

    const role = await getAssignableRole.execute({
      role_id: roleId,
    }, SYSTEM)

    expect(role).toMatchObject({
      key: 'operator',
      role_id: roleId,
    })
    expect(role.keys.length).toBeGreaterThan(0)
  })

  databaseTest('refuses the role of the customers', async () => {
    const roleId = await shippedRole('customer')

    await expect(
      getAssignableRole.execute({
        role_id: roleId,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.outOfScope)
  })
})
