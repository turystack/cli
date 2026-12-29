import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { SeedIam } from '@/support/iam.seed.js'
import { PERMISSION_KEYS } from '@/entities/permission/index.js'

import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'

import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  mockRole,
  Role,
  RoleDeleted,
} from '@/entities/role/index.js'
import { DeleteRoleUseCase } from '@/use-cases/role/delete-role/index.js'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import type { DeleteRoleInput } from '@/use-cases/role/delete-role/delete-role.types.js'
import { mockUserContacts } from '@/entities/user/index.js'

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
    'console:role.create',
    'console:role.update',
  ],
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

const input: DeleteRoleInput = {
  actor,
  organization_id: ORGANIZATION_ID,
  role_id: ROLE_ID,
}

function organizationRole(
  relations: {
    invitations?: {
      status: string
    }[]
    keys?: string[]
    memberships?: unknown[]
  } = {},
): Role {
  return Object.assign(
    mockRole({
      key: 'equipe-financeira',
      kind: 'organization',
      name: 'Equipe Financeira',
      organization_id: ORGANIZATION_ID,
      role_id: ROLE_ID,
    }),
    {
      invitations: relations.invitations ?? [],
      memberships: relations.memberships ?? [],
      role_permissions: (
        relations.keys ?? [
          'console:member.read',
        ]
      ).map((key) => ({
        permission: {
          key,
        },
      })),
    },
  )
}

function deleteRole(found: unknown) {
  const roleRepository = fakeRepository<'iam_role'>({
    findFirstOrThrow: found,
    softDeleteById: found,
  })

  return {
    deleteRole: new DeleteRoleUseCase(roleRepository, publisherService),
    roleRepository,
  }
}

describe('DeleteRoleUseCase', () => {
  it('removes an organization’s role nobody holds or is offered', async () => {
    const { deleteRole: remove, roleRepository } = deleteRole(
      organizationRole({
        invitations: [
          {
            status: 'revoked',
          },
        ],
      }),
    )

    await remove.execute(input, SYSTEM)

    const [query] =
      vi.mocked(roleRepository.findFirstOrThrow).mock.calls[0] ?? []

    expect(readQuery(query).where).toEqual({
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
    })
    expect(query?.with).toMatchObject({
      invitations: {
        columns: {
          status: true,
        },
      },
      memberships: {
        limit: 1,
      },
    })
    expect(roleRepository.softDeleteById).toHaveBeenCalledWith(ROLE_ID, SYSTEM)
    expect(publisherService.publish).toHaveBeenCalledWith(
      RoleDeleted,
      expect.objectContaining({
        identifier: 'rol_00UTbRnXx02ycDK28bqmNXV2#2026-09-07T09:41:33.000Z',
      }),
    )
  })

  it.each([
    [
      'a member holds',
      {
        memberships: [
          {
            membership_id: 'mbr_00UTbSdqC02wF1qAH06PRpRo',
          },
        ],
      },
    ],
    [
      'a pending invitation offers',
      {
        invitations: [
          {
            status: 'pending',
          },
        ],
      },
    ],
  ])('refuses a role %s', async (_holder, relations) => {
    const { deleteRole: remove, roleRepository } = deleteRole(
      organizationRole(relations),
    )

    await expect(remove.execute(input, SYSTEM)).rejects.toThrow(iamExceptions.roleInUse)
    expect(roleRepository.softDeleteById).not.toHaveBeenCalled()
  })

  it('refuses a role granting a key the actor lacks', async () => {
    const { deleteRole: remove, roleRepository } = deleteRole(
      organizationRole({
        keys: [
          'console:organization.update',
        ],
      }),
    )

    await expect(remove.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.roleAboveYours,
    )
    expect(roleRepository.softDeleteById).not.toHaveBeenCalled()
  })

  it('refuses a shipped role', async () => {
    const { deleteRole: remove, roleRepository } = deleteRole(
      Object.assign(mockRole(), {
        invitations: [],
        memberships: [],
        role_permissions: [],
      }),
    )

    await expect(remove.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.roleNotEditable,
    )
    expect(roleRepository.softDeleteById).not.toHaveBeenCalled()
  })

  it('refuses a role the organization cannot see', async () => {
    const { deleteRole: remove } = deleteRole(
      vi.fn(async (_query: unknown, refusal: () => Error) => {
        throw refusal()
      }),
    )

    await expect(remove.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.roleUnavailable,
    )
  })
})

describe('DeleteRoleUseCase, on the database', () => {
  const OWNER_KEYS = Role.grantedKeys(
    PERMISSION_KEYS.filter((key) => key.startsWith('console:')),
  )

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      DeleteRoleUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let deleteRole: DeleteRoleUseCase

  async function organization(slug: string) {
    return database.repository('iam_organization').insert({
      kind: 'customer',
      name: `Acme ${slug}`,
      slug,
    }, SYSTEM)
  }

  async function person(email: string) {
    return database.repository('iam_user').insert({
      ...mockUserContacts(email),
      name: email.split('@')[0] ?? email,
    }, SYSTEM)
  }

  async function ownRole(organizationId: PrefixedId<'org'>, name: string) {
    return database.repository('iam_role').insert({
      description: null,
      key: name.toLowerCase(),
      kind: 'organization',
      name,
      organization_id: organizationId,
    }, SYSTEM)
  }

  const actor: Actor = {
    permissions: OWNER_KEYS,
    user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    deleteRole = database.get(DeleteRoleUseCase)
  })

  databaseTest('soft deletes an own role nobody holds', async () => {
    const acme = await organization('acme')
    const role = await ownRole(acme.organization_id, 'Financeiro')

    const roleDeleted = await deleteRole.execute({
      actor,
      organization_id: acme.organization_id,
      role_id: role.role_id,
    }, SYSTEM)

    expect(roleDeleted.role_id).toBe(role.role_id)
    expect(await database.repository('iam_role').findById(role.role_id, SYSTEM)).toBeUndefined()
  })

  databaseTest('refuses a role a member holds, and another organization’s role', async () => {
    const acme = await organization('acme')
    const globex = await organization('globex')
    const held = await ownRole(acme.organization_id, 'Financeiro')
    const foreign = await ownRole(globex.organization_id, 'Vendas')
    const ana = await person('ana@acme.test')

    await database.repository('iam_membership').insert({
      organization_id: acme.organization_id,
      role_id: held.role_id,
      status: 'active',
      user_id: ana.user_id,
// turystack:if workspaces
      workspace_id: null,
// turystack:end
    }, SYSTEM)

    await expect(
      deleteRole.execute({
        actor,
        organization_id: acme.organization_id,
        role_id: held.role_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleInUse)
    await expect(
      deleteRole.execute({
        actor,
        organization_id: acme.organization_id,
        role_id: foreign.role_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleUnavailable)
    expect(await database.repository('iam_role').findById(held.role_id, SYSTEM)).toMatchObject({
      key: 'financeiro',
    })
  })
})

describe('DeleteRoleUseCase, for the platform, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      DeleteRoleUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  const operator: Actor = {
    permissions: Role.grantedKeys(
      [
        'backoffice:role.delete',
      ],
      'platform',
    ),
    user_id: 'usr_00UTbTGAj02vptbQdLyYx7M9',
  }

  let database: DatabaseCase
  let deleteRole: DeleteRoleUseCase

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    deleteRole = database.get(DeleteRoleUseCase)
  })

  databaseTest('soft deletes any customer’s exclusive role or a standard one nobody holds, and refuses a held one or a shipped one', async () => {
    const acme = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: 'Acme',
      slug: 'acme',
    }, SYSTEM)
    const exclusive = await database.repository('iam_role').insert({
      description: null,
      key: 'financeiro',
      kind: 'organization',
      name: 'Financeiro',
      organization_id: acme.organization_id,
    }, SYSTEM)
    const standard = await database.repository('iam_role').insert({
      description: null,
      key: 'atendimento',
      kind: 'environment',
      name: 'Atendimento',
      organization_id: null,
    }, SYSTEM)
    const ana = await database.repository('iam_user').insert({
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana',
    }, SYSTEM)
    const owner = await database.repository('iam_role').findFirstOrThrow(
      { ...SYSTEM,
      where: (fields, { and, eq, isNull }) =>
        and(eq(fields.key, 'owner'), isNull(fields.organization_id)),
      },
      () => new Error('not seeded'),
    )

    await database.repository('iam_membership').insert({
      organization_id: acme.organization_id,
      role_id: standard.role_id,
      status: 'active',
      user_id: ana.user_id,
// turystack:if workspaces
      workspace_id: null,
// turystack:end
    }, SYSTEM)

    await deleteRole.execute({
      actor: operator,
      role_id: exclusive.role_id,
    }, SYSTEM)

    expect(
      await database.repository('iam_role').findById(exclusive.role_id, SYSTEM),
    ).toBeUndefined()
    await expect(
      deleteRole.execute({
        actor: operator,
        role_id: standard.role_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleInUse)
    await expect(
      deleteRole.execute({
        actor: operator,
        role_id: owner.role_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleNotEditable)
  })
})
