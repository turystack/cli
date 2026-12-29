import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
// turystack:if content_inputs
import type { I18nService } from '@turystack/nestjs-database'
// turystack:end
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
// turystack:if content_inputs

import { CONTENT_REFERENCE_LOCALE } from '__SCOPE__/database'

import { everyLanguage } from '@/entities/role/index.js'
// turystack:end
import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'
import type { PermissionKey } from '@/entities/permission/index.js'
import {
  mockRole,
  Role,
  RoleCreated,
} from '@/entities/role/index.js'
import { CreateRoleUseCase } from '@/use-cases/role/create-role/index.js'
import { ContextModule } from '@turystack/nestjs-context'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { SeedIam } from '@/support/iam.seed.js'
import { iamTables } from '@/database.tables.js'
import { ListPermissionsByKeysUseCase } from '@/use-cases/permission/list-permissions-by-keys/index.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { PUBLISHER_ADAPTER } from '@turystack/nestjs-events/publisher'
import {
  type MemoryPublisherAdapter,
  PublisherTestingModule,
} from '@turystack/nestjs-events/testing'
import { Injectable } from '@nestjs/common'
import { Transactional } from '@turystack/nestjs-database'
import type { CreateRoleInput } from '@/use-cases/role/create-role/create-role.types.js'

const SYSTEM = {
  reader: systemReader(),
}

const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const ROLE_ID: PrefixedId<'rol'> = 'rol_00UTbRnXx02ycDK28bqmNXV2'

const actor: Actor = {
  permissions: [
    'backoffice:member.read',
    'backoffice:profile.read',
    'backoffice:role.read',
    'backoffice:role.create',
    'backoffice:role.update',
  ],
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

const input: CreateRoleInput = {
  actor,
  grants: [
    {
      permission_id: 'prm_00UTbRf9702sxuabjI9LW0v3',
    },
    {
      permission_id: 'prm_00UTbRf9702sxuabjI9LW0v4',
    },
  ],
  name: 'Equipe Financeira',
  permissions: [
    'backoffice:member.read',
  ] as PermissionKey[],
}

const unavailable = vi.fn(async (_query: unknown, refusal: () => Error) => {
  throw refusal()
})

function addRole(taken = false, reread?: unknown) {
// turystack:if content_inputs
  const i18nService = {
    writeCuratedTexts: vi.fn().mockResolvedValue(true),
  } as unknown as I18nService
// turystack:end
  const created = mockRole({
    description: null,
    key: 'equipe-financeira',
    audience: 'platform',
    name: 'Equipe Financeira',
    role_id: ROLE_ID,
  })
  const roleRepository = fakeRepository<'iam_role'>({
    exists: taken,
    findByIdOrThrow:
      reread ??
      Object.assign(created, {
        invitations: [],
        user_roles: [],
        role_permissions: [
          {
            permission: {
              key: 'backoffice:profile.read',
            },
          },
          {
            permission: {
              key: 'backoffice:member.read',
            },
          },
        ],
      }),
    insert: created,
  })
  const rolePermissionRepository = fakeRepository<'iam_role_permission'>({
    insertMany: [],
  })

  return {
// turystack:if content_inputs
    addRole: new CreateRoleUseCase(
      roleRepository,
      rolePermissionRepository,
      publisherService,
      i18nService,
    ),
    i18nService,
// turystack:else
    addRole: new CreateRoleUseCase(roleRepository, rolePermissionRepository, publisherService),
// turystack:end
    rolePermissionRepository,
    roleRepository,
  }
}

describe('CreateRoleUseCase', () => {
// turystack:if content_inputs
  it('writes the name and the description typed in every language', async () => {
    const { addRole: add, i18nService } = addRole()

    await add.execute({
      ...input,
      texts: {
        description: everyLanguage('Pays the bills.'),
        name: everyLanguage('Equipe Financeira'),
      },
    }, SYSTEM)

    expect(i18nService.writeCuratedTexts).toHaveBeenCalledWith(
      'iam_role',
      ROLE_ID,
      {
        description: {
          sourceLocale: CONTENT_REFERENCE_LOCALE,
          texts: everyLanguage('Pays the bills.'),
        },
        name: {
          sourceLocale: CONTENT_REFERENCE_LOCALE,
          texts: everyLanguage('Equipe Financeira'),
        },
      },
    )
  })

// turystack:end
  it('writes the role under the key its name slugs to, with the grants found', async () => {
    const { addRole: add, rolePermissionRepository, roleRepository } = addRole()

    const described = await add.execute(input, SYSTEM)

    const [taken] = vi.mocked(roleRepository.exists).mock.calls[0] ?? []
    const [rereadId] =
      vi.mocked(roleRepository.findByIdOrThrow).mock.calls[0] ?? []

    expect(readQuery(taken)).toMatchObject({
      where: {
        eq: [
          'key',
          'equipe-financeira',
        ],
      },
      withDeleted: true,
    })
    expect(roleRepository.insert).toHaveBeenCalledWith({
      description: null,
      key: 'equipe-financeira',
      audience: 'platform',
      name: 'Equipe Financeira',
    }, SYSTEM)
    expect(rolePermissionRepository.insertMany).toHaveBeenCalledWith([
      {
        permission_id: 'prm_00UTbRf9702sxuabjI9LW0v3',
        role_id: ROLE_ID,
      },
      {
        permission_id: 'prm_00UTbRf9702sxuabjI9LW0v4',
        role_id: ROLE_ID,
      },
    ])
    expect(rereadId).toBe(ROLE_ID)
    expect(described).toEqual({
      can: {
        delete: {
          allowed: true,
          reason: null,
        },
        update: {
          allowed: true,
          reason: null,
        },
      },
      description: null,
      key: 'equipe-financeira',
      audience: 'platform',
      name: 'Equipe Financeira',
      permissions: [
        'backoffice:member.read',
        'backoffice:profile.read',
      ],
      role_id: ROLE_ID,
    })
    expect(publisherService.publish).toHaveBeenCalledWith(
      RoleCreated,
      expect.objectContaining({
        role_id: 'rol_00UTbRnXx02ycDK28bqmNXV2',
      }),
    )
  })

  it('keeps the description given', async () => {
    const { addRole: add, roleRepository } = addRole()

    await add.execute({
      ...input,
      description: 'Pays the bills.',
    }, SYSTEM)

    expect(roleRepository.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        description: 'Pays the bills.',
      }), SYSTEM,
    )
  })

  it('refuses a name whose key another role already has, even on a removed role', async () => {
    const {
      addRole: add,
      rolePermissionRepository,
      roleRepository,
    } = addRole(true)

    await expect(add.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.roleAlreadyExists,
    )
    expect(roleRepository.insert).not.toHaveBeenCalled()
    expect(rolePermissionRepository.insertMany).not.toHaveBeenCalled()
  })

  it('refuses a key the actor lacks, and writes nothing', async () => {
    const { addRole: add, roleRepository } = addRole()

    await expect(
      add.execute({
        ...input,
        permissions: [
          'backoffice:user.read',
        ],
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleAboveYours)
    expect(roleRepository.exists).not.toHaveBeenCalled()
    expect(roleRepository.insert).not.toHaveBeenCalled()
  })

  it('refuses a customer’s key in a role of the team', async () => {
    const { addRole: add, roleRepository } = addRole()

    await expect(
      add.execute({
        ...input,
        permissions: [
          'customer:profile.read',
        ],
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.permissionNotGrantable)
    expect(roleRepository.insert).not.toHaveBeenCalled()
  })

  it('refuses a key the catalogue does not ship', async () => {
    const { addRole: add, roleRepository } = addRole()

    await expect(
      add.execute({
        ...input,
        permissions: [
          'partner:profile.read' as PermissionKey,
        ],
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.permissionNotGrantable)
    expect(roleRepository.insert).not.toHaveBeenCalled()
  })

  it('answers unavailable when the role written cannot be read back', async () => {
    const { addRole: add } = addRole(false, unavailable)

    await expect(add.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.roleUnavailable,
    )
  })
})

// The signal a case throws to undo its transaction, told apart from any refusal.
class RolledBack extends Error {}

@Injectable()
class RollingBack {
  @Transactional()
  async run(work: () => Promise<unknown>): Promise<never> {
    await work()

    throw new RolledBack()
  }
}

describe('CreateRoleUseCase, on the database', () => {
  const actor: Actor = {
    permissions: Role.grantedKeys([
      'backoffice:member.read',
      'backoffice:profile.read',
      'backoffice:profile.update',
      'backoffice:role.read',
      'backoffice:role.create',
      'backoffice:role.update',
    ]),
    user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
  }

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      CreateRoleUseCase,
      ListPermissionsByKeysUseCase,
      RollingBack,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let addRole: CreateRoleUseCase

  async function add(name: string, permissions: PermissionKey[]) {
    const grants = await database.get(ListPermissionsByKeysUseCase).execute({
      keys: Role.grantedKeys(permissions),
    }, SYSTEM)

    return addRole.execute({
      actor,
      grants,
      name,
      permissions,
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    addRole = database.get(CreateRoleUseCase)
  })

  databaseTest('publishes iam.role_created after the commit, and nothing when the caller’s transaction rolls back', async () => {
    const publisherAdapter = database.get(
      PUBLISHER_ADAPTER as never,
    ) as MemoryPublisherAdapter

    publisherAdapter.clear()
    await add('Equipe Financeira', [
      'backoffice:member.read',
    ])

    expect(publisherAdapter.records.map((record) => record.name)).toEqual([
// turystack:if localized_content
      'i18n.translation_requested',
// turystack:end
      'iam.role_created',
    ])

    publisherAdapter.clear()

    await expect(
      database.get(RollingBack).run(() =>
        add('Equipe Comercial', [
          'backoffice:member.read',
        ]),
      ),
    ).rejects.toBeInstanceOf(RolledBack)
    expect(publisherAdapter.records).toEqual([])
  })

  databaseTest('writes the role and one grant per key asked plus the profile pair, and reads them back', async () => {
    const described = await add('Equipe Financeira', [
      'backoffice:member.read',
      'backoffice:role.read',
    ])
    const grants = await database.repository('iam_role_permission')
      .findMany({ ...SYSTEM,
        where: (fields, { eq }) => eq(fields.role_id, described.role_id),
        with: {
          permission: {
            columns: {
              key: true,
            },
          },
        },
      })

    expect(grants.map((grant) => grant.permission?.key).sort()).toEqual([
      'backoffice:member.read',
      ...Role.ownAccountKeys('platform'),
      'backoffice:role.read',
    ].sort())
    expect(described).toMatchObject({
      can: {
        delete: {
          allowed: true,
        },
        update: {
          allowed: true,
        },
      },
      key: 'equipe-financeira',
      audience: 'platform',
      name: 'Equipe Financeira',
      permissions: [
        'backoffice:member.read',
        ...Role.ownAccountKeys('platform'),
        'backoffice:role.read',
      ].sort(),
    })
  })

  databaseTest('refuses a second role whose name slugs to a key taken, even by a removed one', async () => {
    const first = await add('Equipe Financeira', [])

    await expect(add('Equipe  financeira!', [])).rejects.toThrow(
      iamExceptions.roleAlreadyExists,
    )

    await database.repository('iam_role')
      .softDeleteById(first.role_id, SYSTEM)

    await expect(add('Equipe Financeira', [])).rejects.toThrow(
      iamExceptions.roleAlreadyExists,
    )
  })

  databaseTest('refuses a name that slugs to the key of a role the product ships, whose words each locale holds', async () => {
    await expect(add('Operator', [])).rejects.toThrow(
      iamExceptions.roleAlreadyExists,
    )
    await expect(add('Customer', [])).rejects.toThrow(
      iamExceptions.roleAlreadyExists,
    )
  })

})
