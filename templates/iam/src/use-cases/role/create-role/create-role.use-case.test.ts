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

const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'

const ROLE_ID: PrefixedId<'rol'> = 'rol_00UTbRnXx02ycDK28bqmNXV2'

const actor: Actor = {
  permissions: [
    'console:member.read',
    'console:profile.read',
    'console:role.read',
    'console:role.create',
    'console:role.update',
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
  organization_id: ORGANIZATION_ID,
  permissions: [
    'console:member.read',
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
    kind: 'organization',
    name: 'Equipe Financeira',
    organization_id: ORGANIZATION_ID,
    role_id: ROLE_ID,
  })
  const roleRepository = fakeRepository<'iam_role'>({
    exists: taken,
    findByIdOrThrow:
      reread ??
      Object.assign(created, {
        invitations: [],
        memberships: [],
        role_permissions: [
          {
            permission: {
              key: 'console:profile.read',
            },
          },
          {
            permission: {
              key: 'console:member.read',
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
  it('writes the organization’s role under the key its name slugs to, with the grants found', async () => {
    const { addRole: add, rolePermissionRepository, roleRepository } = addRole()

    const described = await add.execute(input, SYSTEM)

    const [taken] = vi.mocked(roleRepository.exists).mock.calls[0] ?? []
    const [rereadId] =
      vi.mocked(roleRepository.findByIdOrThrow).mock.calls[0] ?? []

    expect(readQuery(taken)).toMatchObject({
      where: {
        and: [
          {
            or: [
              {
                eq: [
                  'organization_id',
                  ORGANIZATION_ID,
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
              'equipe-financeira',
            ],
          },
        ],
      },
      withDeleted: true,
    })
    expect(roleRepository.insert).toHaveBeenCalledWith({
      description: null,
      key: 'equipe-financeira',
      kind: 'organization',
      name: 'Equipe Financeira',
      organization_id: ORGANIZATION_ID,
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
      kind: 'organization',
      name: 'Equipe Financeira',
      organization: null,
      permissions: [
        'console:member.read',
        'console:profile.read',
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

  it('refuses a name whose key the organization already used, even on a removed role', async () => {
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
          'console:organization.update',
        ],
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleAboveYours)
    expect(roleRepository.exists).not.toHaveBeenCalled()
    expect(roleRepository.insert).not.toHaveBeenCalled()
  })

  it('refuses a backoffice key in an organization’s role', async () => {
    const { addRole: add, roleRepository } = addRole()

    await expect(
      add.execute({
        ...input,
        permissions: [
          'backoffice:user.read',
        ],
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.backofficeRoleOutsidePlatform)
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
      'console:member.read',
      'console:profile.read',
      'console:profile.update',
      'console:role.read',
      'console:role.create',
      'console:role.update',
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
  let organizationId: PrefixedId<'org'>

  async function add(name: string, permissions: PermissionKey[]) {
    const grants = await database.get(ListPermissionsByKeysUseCase).execute({
      keys: Role.grantedKeys(permissions),
    }, SYSTEM)

    return addRole.execute({
      actor,
      grants,
      name,
      organization_id: organizationId,
      permissions,
    }, SYSTEM)
  }


  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    addRole = database.get(CreateRoleUseCase)

    const organization = await database.repository('iam_organization')
      .insert({
        kind: 'customer',
        name: 'Acme Viagens',
        slug: 'acme-viagens',
      }, SYSTEM)

    organizationId = organization.organization_id
  })

  databaseTest('publishes iam.role_created after the commit, and nothing when the caller’s transaction rolls back', async () => {
    const publisherAdapter = database.get(
      PUBLISHER_ADAPTER as never,
    ) as MemoryPublisherAdapter

    publisherAdapter.clear()
    await add('Equipe Financeira', [
      'console:member.read',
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
          'console:member.read',
        ]),
      ),
    ).rejects.toBeInstanceOf(RolledBack)
    expect(publisherAdapter.records).toEqual([])
  })

  databaseTest('writes the role and one grant per key asked plus the profile pair, and reads them back', async () => {
    const described = await add('Equipe Financeira', [
      'console:member.read',
      'console:role.read',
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
      'console:member.read',
      ...Role.ownAccountKeys('organization'),
      'console:role.read',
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
      kind: 'organization',
      name: 'Equipe Financeira',
      permissions: [
        'console:member.read',
        ...Role.ownAccountKeys('organization'),
        'console:role.read',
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
    await expect(add('Admin', [])).rejects.toThrow(
      iamExceptions.roleAlreadyExists,
    )
    await expect(add('Member', [])).rejects.toThrow(
      iamExceptions.roleAlreadyExists,
    )
  })

  databaseTest('lets two organizations hold a role of the same name', async () => {
    await add('Equipe Financeira', [])

    const other = await database.repository('iam_organization')
      .insert({
        kind: 'customer',
        name: 'Outra',
        slug: 'outra',
      }, SYSTEM)

    organizationId = other.organization_id

    await expect(add('Equipe Financeira', [])).resolves.toMatchObject({
      key: 'equipe-financeira',
    })
  })
})

describe('CreateRoleUseCase, for the platform, on the database', () => {
  const operator: Actor = {
    permissions: Role.grantedKeys(
      [
        'backoffice:role.create',
        'backoffice:role.read',
        'backoffice:user.read',
      ],
      'platform',
    ),
    user_id: 'usr_00UTbTGAj02vptbQdLyYx7M9',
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
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let createRole: CreateRoleUseCase

  async function create(
    kind: 'environment' | 'organization' | 'platform',
    organization: { kind: 'customer' | 'platform'; organization_id: PrefixedId<'org'> } | null,
    permissions: PermissionKey[],
  ) {
    const grants = await database.get(ListPermissionsByKeysUseCase).execute({
      keys: Role.grantedKeys(permissions, kind),
    }, SYSTEM)

    return createRole.execute({
      actor: operator,
      grants,
      kind,
      name: 'Suporte Nível 1',
      organization,
      permissions,
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    createRole = database.get(CreateRoleUseCase)
  })

  databaseTest('writes a standard role for every customer, granting console keys the operator does not hold', async () => {
    const role = await create('environment', null, [
      'console:member.read',
    ])

    expect(role).toMatchObject({
      can: {
        delete: {
          allowed: true,
        },
        update: {
          allowed: true,
        },
      },
      key: 'suporte-nivel-1',
      kind: 'environment',
      organization: null,
      permissions: [
        'console:member.read',
        ...Role.ownAccountKeys('environment'),
      ].sort(),
    })
    await expect(
      database.repository('iam_role').findByIdOrThrow(role.role_id, () => new Error('not written'), SYSTEM),
    ).resolves.toMatchObject({
      organization_id: null,
    })
  })

  databaseTest('writes an exclusive role for one customer, and refuses one without a customer', async () => {
    const acme = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: 'Acme Viagens',
      slug: 'acme-viagens',
    }, SYSTEM)
    const role = await create(
      'organization',
      {
        kind: 'customer',
        organization_id: acme.organization_id,
      },
      [
// turystack:if workspaces
        'console:workspace.read',
// turystack:end
      ],
    )

    expect(role).toMatchObject({
      kind: 'organization',
      organization: {
        name: 'Acme Viagens',
        organization_id: acme.organization_id,
      },
    })
    await expect(create('organization', null, [])).rejects.toThrow(
      iamExceptions.roleOrganizationRequired,
    )
  })

  databaseTest('writes a team role within the operator’s own keys, and refuses one above them or with a customer key', async () => {
    const platform = await database.repository('iam_organization').findFirstOrThrow(
      { ...SYSTEM,
      where: (fields, { eq }) => eq(fields.kind, 'platform'),
      },
      () => new Error('not seeded'),
    )
    const owner = {
      kind: 'platform' as const,
      organization_id: platform.organization_id,
    }

    await expect(
      create('platform', owner, [
        'backoffice:user.read',
      ]),
    ).resolves.toMatchObject({
      kind: 'platform',
      organization: null,
      permissions: [
        ...Role.ownAccountKeys('platform'),
        'backoffice:user.read',
      ].sort(),
    })
    await expect(
      create('platform', owner, [
        'backoffice:organization.suspend',
      ]),
    ).rejects.toThrow(iamExceptions.roleAboveYours)
    await expect(
      create('platform', owner, [
        'console:member.read',
      ]),
    ).rejects.toThrow(iamExceptions.permissionNotGrantable)
  })
})
