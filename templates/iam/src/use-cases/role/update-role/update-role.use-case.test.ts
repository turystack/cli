import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { trackEntity } from '@turystack/entity'
// turystack:if content_inputs
import { type I18nService, runInLocale } from '@turystack/nestjs-database'
// turystack:end
// turystack:if content_translation
import { readReference, runInLocale } from '@turystack/nestjs-database'
// turystack:end
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
// turystack:if content_inputs
import { everyLanguage } from '@/entities/role/index.js'
// turystack:end
import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'
import {
  mockRole,
  Role,
  RoleUpdated,
} from '@/entities/role/index.js'
import { UpdateRoleUseCase } from '@/use-cases/role/update-role/index.js'
import { ContextModule } from '@turystack/nestjs-context'
// turystack:if localized_content
import {
  CONTENT_LOCALES,
  CONTENT_REFERENCE_LOCALE,
  databaseRelations,
  databaseSchema,
} from '__SCOPE__/database'
// turystack:else
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
// turystack:end
import { SeedIam } from '@/support/iam.seed.js'
import { iamTables } from '@/database.tables.js'
import type { PermissionKey } from '@/entities/permission/index.js'
import { ListPermissionsByKeysUseCase } from '@/use-cases/permission/list-permissions-by-keys/index.js'
import { CreateRoleUseCase } from '@/use-cases/role/create-role/index.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
// turystack:if localized_content
import { PUBLISHER_ADAPTER } from '@turystack/nestjs-events/publisher'
import {
  type MemoryPublisherAdapter,
  PublisherTestingModule,
} from '@turystack/nestjs-events/testing'
// turystack:else
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
// turystack:end
import type { UpdateRoleInput } from '@/use-cases/role/update-role/update-role.types.js'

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

const SCOPED_TO_THE_ORGANIZATION = {
  and: [
    {
      eq: [
        'role_id',
        ROLE_ID,
      ],
    },
    {
      or: [
        {
          and: [
            {
              isNull: 'organization_id',
            },
            {
              eq: [
                'kind',
                'environment',
              ],
            },
          ],
        },
        {
          eq: [
            'organization_id',
            ORGANIZATION_ID,
          ],
        },
      ],
    },
  ],
}

function withRelations(role: Role, keys: string[]) {
  return Object.assign(trackEntity(role), {
    invitations: [],
    memberships: [],
    role_permissions: keys.map((key) => ({
      permission: {
        key,
      },
    })),
  })
}

function organizationRole(
  name = 'Equipe Financeira',
  keys = [
    'console:member.read',
  ],
  description: string | null = null,
) {
  return withRelations(
    mockRole({
      description,
      key: 'equipe-financeira',
      kind: 'organization',
      name,
      organization_id: ORGANIZATION_ID,
      role_id: ROLE_ID,
    }),
    keys,
  )
}

async function unavailable(
  _query: unknown,
  refusal: () => Error,
): Promise<never> {
  throw refusal()
}

function editRole(
  found: unknown = organizationRole(),
  reread: unknown = organizationRole('Financeiro', [
    'console:profile.read',
    'console:role.read',
  ]),
) {
  const roleRepository = fakeRepository<'iam_role'>({
    findByIdOrThrow: reread,
    findFirstOrThrow: found,
    update: vi.fn(async (role: Role) => role),
  })
  const rolePermissionRepository = fakeRepository<'iam_role_permission'>({
    deleteMany: [],
    insertMany: [],
  })

  return {
// turystack:if content_inputs
    editRole: new UpdateRoleUseCase(
      roleRepository,
      rolePermissionRepository,
      publisherService,
      {
        writeCuratedTexts: vi.fn(),
      } as unknown as I18nService,
    ),
// turystack:else
    editRole: new UpdateRoleUseCase(roleRepository, rolePermissionRepository, publisherService),
// turystack:end
    rolePermissionRepository,
    roleRepository,
  }
}

const input: UpdateRoleInput = {
  actor,
  organization_id: ORGANIZATION_ID,
  role_id: ROLE_ID,
}

describe('UpdateRoleUseCase', () => {
  beforeEach(() => {
    vi.mocked(publisherService.publish).mockClear()
  })

  it('renames the organization’s role and rewrites its grants, then reads it back', async () => {
    const {
      editRole: edit,
      rolePermissionRepository,
      roleRepository,
    } = editRole()

    const described = await edit.execute({
      ...input,
      description: 'Pays the bills.',
      grants: [
        {
          permission_id: 'prm_00UTbRf9702sxuabjI9LW0v7',
        },
      ],
      name: 'Financeiro',
      permissions: [
        'console:role.read',
      ],
    }, SYSTEM)

    const [found] =
      vi.mocked(roleRepository.findFirstOrThrow).mock.calls[0] ?? []
    const [rereadId] =
      vi.mocked(roleRepository.findByIdOrThrow).mock.calls[0] ?? []
    const [removed] =
      vi.mocked(rolePermissionRepository.deleteMany).mock.calls[0] ?? []

    expect(readQuery(found).where).toEqual(SCOPED_TO_THE_ORGANIZATION)
    expect(readQuery(removed).where).toEqual({
      eq: [
        'role_id',
        ROLE_ID,
      ],
    })
    expect(rolePermissionRepository.insertMany).toHaveBeenCalledWith([
      {
        permission_id: 'prm_00UTbRf9702sxuabjI9LW0v7',
        role_id: ROLE_ID,
      },
    ])
    expect(roleRepository.update).toHaveBeenCalledWith(
      expect.objectContaining({
        description: 'Pays the bills.',
        name: 'Financeiro',
        role_id: ROLE_ID,
      }),
      { ...SYSTEM,
        touch: true,
      },
    )
    expect(rereadId).toBe(ROLE_ID)
    expect(described).toMatchObject({
      name: 'Financeiro',
      permissions: [
        'console:profile.read',
        'console:role.read',
      ],
    })
    expect(publisherService.publish).toHaveBeenCalledWith(
      RoleUpdated,
      expect.objectContaining({
        changes: {
          description: {
            after: 'Pays the bills.',
            before: null,
          },
          name: {
            after: 'Financeiro',
            before: 'Equipe Financeira',
          },
          permissions: {
            after: Role.grantedKeys([
              'console:role.read',
            ]).sort(),
            before: [
              'console:member.read',
            ],
          },
        },
        identifier: 'rol_00UTbRnXx02ycDK28bqmNXV2#2026-09-07T09:41:33.000Z',
      }),
    )
  })

  it('leaves the grants alone when no permissions are given', async () => {
    const {
      editRole: edit,
      rolePermissionRepository,
      roleRepository,
    } = editRole()

    await edit.execute({
      ...input,
      name: 'Financeiro',
    }, SYSTEM)

    expect(rolePermissionRepository.deleteMany).not.toHaveBeenCalled()
    expect(rolePermissionRepository.insertMany).not.toHaveBeenCalled()
    expect(roleRepository.update).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Financeiro',
      }),
      { ...SYSTEM,
        touch: false,
      },
    )
    expect(publisherService.publish).toHaveBeenCalledWith(
      RoleUpdated,
      expect.objectContaining({
        changes: {
          name: {
            after: 'Financeiro',
            before: 'Equipe Financeira',
          },
        },
      }),
    )
  })

  it('clears the description, and changes nothing else', async () => {
    const { editRole: edit } = editRole(
      organizationRole(
        'Equipe Financeira',
        [
          'console:member.read',
        ],
        'Pays the bills.',
      ),
    )

    await edit.execute({
      ...input,
      description: null,
    }, SYSTEM)

    expect(publisherService.publish).toHaveBeenCalledWith(
      RoleUpdated,
      expect.objectContaining({
        changes: {
          description: {
            after: null,
            before: 'Pays the bills.',
          },
        },
      }),
    )
  })

  it('writes, reads back and announces nothing when the name and the description sent are the ones it has', async () => {
    const {
      editRole: edit,
      rolePermissionRepository,
      roleRepository,
    } = editRole()

    const described = await edit.execute({
      ...input,
      description: null,
      name: 'Equipe Financeira',
    }, SYSTEM)

    expect(described).toMatchObject({
      name: 'Equipe Financeira',
      permissions: [
        'console:member.read',
      ],
    })
    expect(roleRepository.findFirstOrThrow).toHaveBeenCalledTimes(1)
    expect(roleRepository.findByIdOrThrow).not.toHaveBeenCalled()
    expect(roleRepository.update).not.toHaveBeenCalled()
    expect(rolePermissionRepository.deleteMany).not.toHaveBeenCalled()
    expect(publisherService.publish).not.toHaveBeenCalled()
  })

  it('refuses new grants above the actor’s, and rewrites nothing', async () => {
    const {
      editRole: edit,
      rolePermissionRepository,
      roleRepository,
    } = editRole()

    await expect(
      edit.execute({
        ...input,
        grants: [],
        permissions: [
          'console:organization.update',
        ],
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleAboveYours)
    expect(rolePermissionRepository.deleteMany).not.toHaveBeenCalled()
    expect(roleRepository.update).not.toHaveBeenCalled()
  })

  it('refuses a backoffice grant', async () => {
    const { editRole: edit, rolePermissionRepository } = editRole()

    await expect(
      edit.execute({
        ...input,
        grants: [],
        permissions: [
          'backoffice:user.read',
        ],
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.backofficeRoleOutsidePlatform)
    expect(rolePermissionRepository.deleteMany).not.toHaveBeenCalled()
  })

  it('refuses a role that already grants a key the actor lacks', async () => {
    const { editRole: edit, roleRepository } = editRole(
      organizationRole('Equipe Financeira', [
        'console:organization.update',
      ]),
    )

    await expect(
      edit.execute({
        ...input,
        name: 'Financeiro',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleAboveYours)
    expect(roleRepository.update).not.toHaveBeenCalled()
  })

  it('refuses a shipped role', async () => {
    const { editRole: edit, roleRepository } = editRole(
      withRelations(mockRole(), []),
    )

    await expect(
      edit.execute({
        ...input,
        name: 'Dono',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleNotEditable)
    expect(roleRepository.update).not.toHaveBeenCalled()
  })

  it('refuses a role the organization cannot see', async () => {
    const { editRole: edit } = editRole(vi.fn(unavailable))

    await expect(edit.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.roleUnavailable,
    )
  })

  it('answers unavailable when the role edited cannot be read back', async () => {
    const { editRole: edit } = editRole(
      organizationRole(),
      vi.fn(unavailable),
    )

    await expect(
      edit.execute({
        ...input,
        name: 'Financeiro',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleUnavailable)
  })
})

describe('UpdateRoleUseCase, on the database', () => {
  const actor: Actor = {
    permissions: Role.grantedKeys([
      'console:member.invite',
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
      UpdateRoleUseCase,
      ListPermissionsByKeysUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let editRole: UpdateRoleUseCase
  let organizationId: PrefixedId<'org'>
  let roleId: PrefixedId<'rol'>

  function grantsOf(permissions: PermissionKey[]) {
    return database.get(ListPermissionsByKeysUseCase).execute({
      keys: Role.grantedKeys(permissions),
    }, SYSTEM)
  }

  async function grantedKeys() {
    const grants = await database.repository('iam_role_permission')
      .findMany({ ...SYSTEM,
        where: (fields, { eq }) => eq(fields.role_id, roleId),
        with: {
          permission: {
            columns: {
              key: true,
            },
          },
        },
      })

    return grants.map((grant) => grant.permission?.key).sort()
  }


  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    editRole = database.get(UpdateRoleUseCase)

    const organization = await database.repository('iam_organization')
      .insert({
        kind: 'customer',
        name: 'Acme Viagens',
        slug: 'acme-viagens',
      }, SYSTEM)
    const permissions: PermissionKey[] = [
      'console:member.read',
    ]
    const role = await database.get(CreateRoleUseCase).execute({
      actor,
      grants: await grantsOf(permissions),
      name: 'Equipe Financeira',
      organization_id: organization.organization_id,
      permissions,
    }, SYSTEM)

    organizationId = organization.organization_id
    roleId = role.role_id
  })

  databaseTest('replaces the grants with the keys asked plus the profile pair, and renames the role', async () => {
    const permissions: PermissionKey[] = [
      'console:member.invite',
      'console:role.read',
    ]

    const described = await editRole.execute({
      actor,
      description: 'Pays the bills.',
      grants: await grantsOf(permissions),
      name: 'Financeiro',
      organization_id: organizationId,
      permissions,
      role_id: roleId,
    }, SYSTEM)

    expect(await grantedKeys()).toEqual([
      'console:member.invite',
      ...Role.ownAccountKeys('organization'),
      'console:role.read',
    ].sort())
    expect(described).toMatchObject({
      description: 'Pays the bills.',
      key: 'equipe-financeira',
      name: 'Financeiro',
      permissions: [
        'console:member.invite',
        ...Role.ownAccountKeys('organization'),
        'console:role.read',
      ].sort(),
    })
  })

// turystack:if content_translation
  databaseTest('takes an edit in the language of who writes, and asks for the others', async () => {
    const publisherAdapter = database.get(
      PUBLISHER_ADAPTER as never,
    ) as MemoryPublisherAdapter

    const writing = CONTENT_LOCALES.at(-1) ?? CONTENT_REFERENCE_LOCALE

    publisherAdapter.clear()
    await runInLocale(writing, () =>
      editRole.execute({
        actor,
        name: 'Finance',
        organization_id: organizationId,
        role_id: roleId,
      }, SYSTEM),
    )

    const written = await readReference(() =>
      database.repository('iam_role').findById(roleId, SYSTEM),
    )

    expect(written?.name).toBe('Finance')
    expect(publisherAdapter.records.map((record) => record.name)).toEqual([
      'i18n.translation_requested',
      'iam.role_updated',
    ])
  })

// turystack:end
// turystack:if content_inputs
  databaseTest('writes each language as typed, and announces only the ones that changed', async () => {
    const publisherAdapter = database.get(
      PUBLISHER_ADAPTER as never,
    ) as MemoryPublisherAdapter

    const texts = {
      description: null,
      name: {
        ...everyLanguage('Equipe Financeira'),
        [CONTENT_LOCALES[1]]: 'Finance',
      },
    }
    const edit = () =>
      editRole.execute({
        actor,
        name: texts.name[CONTENT_REFERENCE_LOCALE],
        organization_id: organizationId,
        role_id: roleId,
        texts,
      }, SYSTEM)

    publisherAdapter.clear()
    await edit()

    const names: Record<string, string | undefined> = {}

    for (const locale of CONTENT_LOCALES) {
      const role = await runInLocale(locale, () =>
        database.repository('iam_role').findById(roleId, SYSTEM),
      )

      names[locale] = role?.name
    }

    const roleUpdated = publisherAdapter.records.find(
      (record) => record.name === 'iam.role_updated',
    )

    expect(names).toEqual(texts.name)
    expect(roleUpdated?.data).toMatchObject({
      changes: {
        name: {
          after: {
            [CONTENT_LOCALES[1]]: 'Finance',
          },
          before: {
            [CONTENT_LOCALES[1]]: 'Equipe Financeira',
          },
        },
      },
    })

    publisherAdapter.clear()
    await edit()

    expect(publisherAdapter.records).toEqual([])
  })

// turystack:end
  databaseTest('keeps the grants when only the name changes', async () => {
    await editRole.execute({
      actor,
      name: 'Financeiro',
      organization_id: organizationId,
      role_id: roleId,
    }, SYSTEM)

    expect(await grantedKeys()).toEqual([
      'console:member.read',
      ...Role.ownAccountKeys('organization'),
    ].sort())
  })

  databaseTest('refuses grants above the actor’s and leaves the old ones in place', async () => {
    const permissions: PermissionKey[] = [
      'console:organization.update',
    ]

    await expect(
      editRole.execute({
        actor,
        grants: await grantsOf(permissions),
        organization_id: organizationId,
        permissions,
        role_id: roleId,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleAboveYours)
    expect(await grantedKeys()).toEqual([
      'console:member.read',
      ...Role.ownAccountKeys('organization'),
    ].sort())
  })

  databaseTest('refuses another organization’s role', async () => {
    const other = await database.repository('iam_organization')
      .insert({
        kind: 'customer',
        name: 'Outra',
        slug: 'outra',
      }, SYSTEM)

    await expect(
      editRole.execute({
        actor,
        name: 'Roubado',
        organization_id: other.organization_id,
        role_id: roleId,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleUnavailable)
  })
})

describe('UpdateRoleUseCase, for the platform, on the database', () => {
  const operator: Actor = {
    permissions: Role.grantedKeys(
      [
        'backoffice:role.update',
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
      UpdateRoleUseCase,
      ListPermissionsByKeysUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let updateRole: UpdateRoleUseCase

  async function grantsOf(
    permissions: PermissionKey[],
    kind: 'environment' | 'platform',
  ) {
    return database.get(ListPermissionsByKeysUseCase).execute({
      keys: Role.grantedKeys(permissions, kind),
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    updateRole = database.get(UpdateRoleUseCase)
  })

  databaseTest('rewrites a standard role’s console keys, which the operator does not hold', async () => {
    const standard = await database.get(CreateRoleUseCase).execute({
      actor: operator,
      grants: await grantsOf(
        [
          'console:member.read',
        ],
        'environment',
      ),
      kind: 'environment',
      name: 'Atendimento',
      organization: null,
      permissions: [
        'console:member.read',
      ],
    }, SYSTEM)
    const permissions: PermissionKey[] = [
      'console:member.read',
      'console:member.invite',
    ]

    await expect(
      updateRole.execute({
        actor: operator,
        grants: await grantsOf(permissions, 'environment'),
        name: 'Atendimento Pleno',
        permissions,
        role_id: standard.role_id,
      }, SYSTEM),
    ).resolves.toMatchObject({
      name: 'Atendimento Pleno',
      organization: null,
      permissions: [
        ...permissions,
        ...Role.ownAccountKeys('environment'),
      ].sort(),
    })
  })

  databaseTest('refuses a role the product ships, and a team role above the operator’s keys', async () => {
    const owner = await database.repository('iam_role').findFirstOrThrow(
      { ...SYSTEM,
      where: (fields, { and, eq, isNull }) =>
        and(eq(fields.key, 'owner'), isNull(fields.organization_id)),
      },
      () => new Error('not seeded'),
    )
    const operatorRole = await database.repository('iam_role').findFirstOrThrow(
      { ...SYSTEM,
      where: (fields, { and, eq, isNull }) =>
        and(eq(fields.key, 'operator'), isNull(fields.organization_id)),
      },
      () => new Error('not seeded'),
    )

    await expect(
      updateRole.execute({
        actor: operator,
        name: 'Dono',
        role_id: owner.role_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleNotEditable)
    await expect(
      updateRole.execute({
        actor: operator,
        name: 'Operador',
        role_id: operatorRole.role_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleNotEditable)
  })
})
