import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { SeedIam } from '@/support/iam.seed.js'
import { PLATFORM_PERMISSION_KEYS } from '@/entities/role/index.js'
import { PLATFORM_ORGANIZATION_SLUG } from '@/entities/organization/index.js'

import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockPermission, PERMISSION } from '@/entities/permission/index.js'
import {
  mockRole,
  RoleCreated,
} from '@/entities/role/index.js'
import { CreatePlatformRoleUseCase } from '@/use-cases/role/create-platform-role/index.js'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import type { CreatePlatformRoleInput } from '@/use-cases/role/create-platform-role/create-platform-role.types.js'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const PLATFORM_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'
const ROLE_ID: PrefixedId<'rol'> = 'rol_00UTbRnXx02ycDK28bqmNXVI'
const PERSON_ID: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'

const USER_READ = mockPermission({
  audience: 'backoffice',
  key: PERMISSION.backoffice.user.read,
  permission_id: 'prm_00UTbRf9702sxuabjI9LW0vJ',
})
const ORGANIZATION_READ = mockPermission({
  audience: 'backoffice',
  key: PERMISSION.backoffice.organization.read,
  permission_id: 'prm_00UTbRf9702sxuabjI9LW0vK',
})

function addPlatformRole(
  options: {
    taken?: boolean
  } = {},
) {
  const roleRepository = fakeRepository<'iam_role'>({
    exists: options.taken ?? false,
    insert: mockRole({
      kind: 'platform',
      organization_id: PLATFORM_ID,
      role_id: ROLE_ID,
    }),
  })
  const rolePermissionRepository = fakeRepository<'iam_role_permission'>({
    insertMany: [],
  })

  return {
    addPlatformRole: new CreatePlatformRoleUseCase(
      roleRepository,
      rolePermissionRepository,
      publisherService,
    ),
    rolePermissionRepository,
    roleRepository,
  }
}

const input: CreatePlatformRoleInput = {
  created_by: PERSON_ID,
  grants: [
    ORGANIZATION_READ,
    USER_READ,
  ],
  name: 'e2e-202611281200-1a2b3c4d-reader',
  organization_id: PLATFORM_ID,
  permissions: [
    PERMISSION.backoffice.user.read,
    PERMISSION.backoffice.organization.read,
    PERMISSION.backoffice.user.read,
  ],
}

describe('CreatePlatformRoleUseCase', () => {
  it('writes a platform role granting exactly the keys, authored by the person it is for', async () => {
    const test = addPlatformRole()

    await expect(test.addPlatformRole.execute(input, SYSTEM)).resolves.toEqual({
      permissions: [
        PERMISSION.backoffice.organization.read,
        PERMISSION.backoffice.user.read,
      ],
      role_id: ROLE_ID,
    })

    expect(test.roleRepository.insert).toHaveBeenCalledWith({
      created_by: PERSON_ID,
      description: null,
      key: 'e2e-202611281200-1a2b3c4d-reader',
      kind: 'platform',
      name: 'e2e-202611281200-1a2b3c4d-reader',
      organization_id: PLATFORM_ID,
    }, SYSTEM)
    expect(test.rolePermissionRepository.insertMany).toHaveBeenCalledWith([
      {
        created_by: PERSON_ID,
        permission_id: ORGANIZATION_READ.permission_id,
        role_id: ROLE_ID,
      },
      {
        created_by: PERSON_ID,
        permission_id: USER_READ.permission_id,
        role_id: ROLE_ID,
      },
    ])
    expect(publisherService.publish).toHaveBeenCalledWith(
      RoleCreated,
      expect.objectContaining({
        role_id: 'rol_00UTbRnXx02ycDK28bqmNXVI',
      }),
    )
  })

  it('writes a role that grants nothing', async () => {
    const test = addPlatformRole()

    await expect(
      test.addPlatformRole.execute({
        ...input,
        grants: [],
        permissions: [],
      }, SYSTEM),
    ).resolves.toEqual({
      permissions: [],
      role_id: ROLE_ID,
    })
    expect(test.rolePermissionRepository.insertMany).toHaveBeenCalledWith([])
  })

  it('refuses a key of a customer audience, writing nothing', async () => {
    const test = addPlatformRole()

    await expect(
      test.addPlatformRole.execute({
        ...input,
        permissions: [
          PERMISSION.console.member.read,
        ],
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.permissionNotGrantable)
    expect(test.roleRepository.insert).not.toHaveBeenCalled()
  })

  it('refuses a key the seed has not written: no grant was found for it', async () => {
    const test = addPlatformRole()

    await expect(
      test.addPlatformRole.execute({
        ...input,
        grants: [
          USER_READ,
        ],
      }, SYSTEM),
    ).rejects.toThrow(
      iamExceptions.permissionNotGrantable,
    )
    expect(test.roleRepository.insert).not.toHaveBeenCalled()
  })

  it('refuses a name the platform already holds a role under', async () => {
    const test = addPlatformRole({
      taken: true,
    })

    await expect(test.addPlatformRole.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.roleAlreadyExists,
    )

    const [taken] = vi.mocked(test.roleRepository.exists).mock.calls[0] ?? []

    expect(readQuery(taken)).toMatchObject({
      where: {
        and: [
          {
            or: [
              {
                eq: [
                  'organization_id',
                  PLATFORM_ID,
                ],
              },
              {
                isNull: 'organization_id',
              },
            ],
          },
          {
            eq: [
              'key',
              'e2e-202611281200-1a2b3c4d-reader',
            ],
          },
        ],
      },
      withDeleted: true,
    })
    expect(test.rolePermissionRepository.insertMany).not.toHaveBeenCalled()
  })
})

describe('CreatePlatformRoleUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      CreatePlatformRoleUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let createPlatformRole: CreatePlatformRoleUseCase

  async function person(email: string) {
    return database.repository('iam_user').insert({
      ...mockUserContacts(email),
      name: email.split('@')[0] ?? email,
    }, SYSTEM)
  }

  async function platformRole(name: string) {
    const platform = await database.repository('iam_organization').findFirstOrThrow(
      { ...SYSTEM,
        where: (fields, { eq }) => eq(fields.slug, PLATFORM_ORGANIZATION_SLUG),
      },
      () => new Error('no platform organization'),
    )
    const creator = await person(`${name.toLowerCase()}@platform.test`)
    const permissions = PLATFORM_PERMISSION_KEYS.slice(0, 2)
    const grants = await database.repository('iam_permission').findMany({ ...SYSTEM,
      where: (fields, { inArray }) => inArray(fields.key, permissions),
    })

    return {
      created_by: creator.user_id,
      grants,
      name,
      organization_id: platform.organization_id,
      permissions,
    }
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    createPlatformRole = database.get(CreatePlatformRoleUseCase)
  })

  databaseTest('stores the platform role with one grant per key', async () => {
    const input = await platformRole('Suporte')

    const created = await createPlatformRole.execute(input, SYSTEM)

    const grants = await database.repository('iam_role_permission').findMany({
      where: (fields, { eq }) => eq(fields.role_id, created.role_id),
    })

    expect(
      await database.repository('iam_role').findById(created.role_id, SYSTEM),
    ).toMatchObject({
      key: 'suporte',
      kind: 'platform',
      organization_id: input.organization_id,
    })
    expect(grants.map((grant) => grant.permission_id).sort()).toEqual(
      input.grants.map((grant) => grant.permission_id).sort(),
    )
  })

  databaseTest('refuses a name whose key a removed role still holds', async () => {
    const input = await platformRole('Suporte')
    const created = await createPlatformRole.execute(input, SYSTEM)

    await database.repository('iam_role').softDeleteById(created.role_id, SYSTEM)

    await expect(createPlatformRole.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.roleAlreadyExists,
    )
  })
})
