import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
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

const OPERATOR = {
  reader: {
    kind: 'operator',
  },
} as const


const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'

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
  it('answers a shipped role with the keys it grants', async () => {
    const { getAssignableRole: get, roleRepository } = getAssignableRole(
      withGrants(
        mockRole({
          key: 'member',
          name: 'Member',
        }),
        [
          'console:member.read',
          'console:profile.read',
        ],
      ),
    )

    await expect(
      get.execute({
        organization_id: ORGANIZATION_ID,
        role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
      }, SYSTEM),
    ).resolves.toEqual({
      key: 'member',
      keys: [
        'console:member.read',
        'console:profile.read',
      ],
      name: 'Member',
      organization_id: null,
      role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
    })

    const [id] =
      vi.mocked(roleRepository.findByIdOrThrow).mock.calls[0] ?? []

    expect(id).toBe('rol_00UTbRnXx02ycDK28bqmNXUm')
  })

  it('answers the organization’s own role', async () => {
    const { getAssignableRole: get } = getAssignableRole(
      withGrants(
        mockRole({
          key: 'equipe-financeira',
          kind: 'organization',
          organization_id: ORGANIZATION_ID,
        }),
        [],
      ),
    )

    await expect(
      get.execute({
        organization_id: ORGANIZATION_ID,
        role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
      }, SYSTEM),
    ).resolves.toMatchObject({
      key: 'equipe-financeira',
      organization_id: ORGANIZATION_ID,
    })
  })

  it.each([
    [
      'another organization’s',
      mockRole({
        kind: 'organization',
        organization_id: 'org_00UTbS6uO030GzsnP45TGzpR',
      }),
    ],
    [
      'a platform',
      mockRole({
        key: 'operator',
        kind: 'platform',
      }),
    ],
  ])('refuses %s role as out of scope', async (_whose, role) => {
    const { getAssignableRole: get } = getAssignableRole(withGrants(role, []))

    await expect(
      get.execute({
        organization_id: ORGANIZATION_ID,
        role_id: role.role_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.outOfScope)
  })

  it('answers a platform role to the platform’s own team', async () => {
    const { getAssignableRole: get } = getAssignableRole(
      withGrants(
        mockRole({
          key: 'operator',
          kind: 'platform',
        }),
        [],
      ),
    )

    await expect(
      get.execute({
        organization_id: ORGANIZATION_ID,
        role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
      }, OPERATOR),
    ).resolves.toMatchObject({
      key: 'operator',
    })
  })

  it('refuses a customer’s role to the platform’s own team', async () => {
    const { getAssignableRole: get } = getAssignableRole(
      withGrants(
        mockRole({
          key: 'owner',
        }),
        [],
      ),
    )

    await expect(
      get.execute({
        organization_id: ORGANIZATION_ID,
        role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
      }, OPERATOR),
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
        organization_id: ORGANIZATION_ID,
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

  async function organization(slug: string) {
    return database.repository('iam_organization').insert({
      kind: 'customer',
      name: `Acme ${slug}`,
      slug,
    }, SYSTEM)
  }

  async function shippedRole(key: string) {
    const role = await database.repository('iam_role').findFirstOrThrow(
      { ...SYSTEM,
        where: (fields, { and, eq, isNull }) =>
          and(eq(fields.key, key), isNull(fields.organization_id)),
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
    const acme = await organization('acme')
    const roleId = await shippedRole('member')

    const role = await getAssignableRole.execute({
      organization_id: acme.organization_id,
      role_id: roleId,
    }, SYSTEM)

    expect(role).toMatchObject({
      key: 'member',
      organization_id: null,
      role_id: roleId,
    })
    expect(role.keys.length).toBeGreaterThan(0)
  })

  databaseTest('hands the operator role only to the platform’s own team', async () => {
    const acme = await organization('acme')
    const platform = await database.repository('iam_organization').findFirstOrThrow(
      { ...SYSTEM,
        where: (fields, { eq }) => eq(fields.kind, 'platform'),
      },
      () => new Error('no platform organization'),
    )
    const operatorRoleId = await shippedRole('operator')

    await expect(
      getAssignableRole.execute({
        organization_id: platform.organization_id,
        role_id: operatorRoleId,
      }, OPERATOR),
    ).resolves.toMatchObject({
      key: 'operator',
    })
    await expect(
      getAssignableRole.execute({
        organization_id: acme.organization_id,
        role_id: operatorRoleId,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.outOfScope)
  })

  databaseTest('refuses another organization’s own role', async () => {
    const acme = await organization('acme')
    const globex = await organization('globex')
    const foreign = await database.repository('iam_role').insert({
      description: null,
      key: 'vendas',
      kind: 'organization',
      name: 'Vendas',
      organization_id: globex.organization_id,
    }, SYSTEM)

    await expect(
      getAssignableRole.execute({
        organization_id: acme.organization_id,
        role_id: foreign.role_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.outOfScope)
  })
})
