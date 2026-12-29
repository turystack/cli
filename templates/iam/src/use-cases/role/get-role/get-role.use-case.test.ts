import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
// turystack:if content_inputs
import { everyLanguage } from '@/entities/role/index.js'
// turystack:end
import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { mockRole } from '@/entities/role/index.js'
import { GetRoleUseCase } from '@/use-cases/role/get-role/index.js'
import { ContextModule } from '@turystack/nestjs-context'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { SeedIam } from '@/support/iam.seed.js'
import { iamTables } from '@/database.tables.js'
import {
  Invitation,
  mockInvitedContact,
} from '@/entities/invitation/index.js'
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import type { GetRoleInput } from '@/use-cases/role/get-role/get-role.types.js'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'

const ROLE_ID: PrefixedId<'rol'> = 'rol_00UTbRnXx02ycDK28bqmNXV2'

const actor: Actor = {
  permissions: [
    'console:member.read',
    'console:role.read',
  ],
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

const input: GetRoleInput = {
  actor,
  organization_id: ORGANIZATION_ID,
  role_id: ROLE_ID,
}

function getRole(findFirstOrThrow: unknown) {
  const roleRepository = fakeRepository<'iam_role'>({
// turystack:if localized_content
    findByIdOrThrow: mockRole({
      name: 'Equipe Financeira',
    }),
// turystack:end
    findFirstOrThrow,
  })

  return {
    getRole: new GetRoleUseCase(roleRepository),
    roleRepository,
  }
}

describe('GetRoleUseCase', () => {
  it('reads a shipped or own role, with its grants and whether anyone holds it, in one statement', async () => {
    const { getRole: get, roleRepository } = getRole(
      Object.assign(
        mockRole({
          key: 'equipe-financeira',
          kind: 'organization',
          name: 'Equipe Financeira',
          organization_id: ORGANIZATION_ID,
          role_id: ROLE_ID,
        }),
        {
          invitations: [],
          memberships: [
            {
              membership_id: 'mbr_00UTbSdqC02wF1qAH06PRpRo',
            },
          ],
          role_permissions: [
            {
              permission: {
                key: 'console:role.read',
              },
            },
            {
              permission: {
                key: 'console:member.read',
              },
            },
            {
              permission: null,
            },
          ],
        },
      ),
    )

    const described = await get.execute(input, SYSTEM)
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
    expect(query?.with).toEqual({
      organization: {
        columns: {
          name: true,
          organization_id: true,
        },
      },
      invitations: {
        columns: {
          status: true,
        },
      },
      memberships: {
        columns: {
          membership_id: true,
        },
        limit: 1,
      },
      role_permissions: {
        with: {
          permission: {
            columns: {
              key: true,
            },
          },
        },
      },
    })
    expect(described).toEqual({
      can: {
        delete: {
          allowed: false,
          reason: 'iam.role_in_use',
        },
        update: {
          allowed: true,
          reason: null,
        },
      },
      description: 'Full access to the organization, including its members.',
      key: 'equipe-financeira',
      kind: 'organization',
      name: 'Equipe Financeira',
      organization: null,
      permissions: [
        'console:member.read',
        'console:role.read',
      ],
// turystack:if content_translation
      reference: {
        description: 'Full access to the organization, including its members.',
        name: 'Equipe Financeira',
      },
// turystack:end
      role_id: ROLE_ID,
// turystack:if content_inputs
      texts: {
        description: everyLanguage(
          'Full access to the organization, including its members.',
        ),
        name: everyLanguage('Equipe Financeira'),
      },
// turystack:end
    })
  })

  it('refuses a role the organization cannot see', async () => {
    const { getRole: get } = getRole(
      vi.fn(async (_query: unknown, refusal: () => Error) => {
        throw refusal()
      }),
    )

    await expect(get.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.roleUnavailable,
    )
  })
})

describe('GetRoleUseCase, on the database', () => {
  const actor: Actor = {
    permissions: [
      'console:member.read',
      'console:profile.read',
      'console:profile.update',
      'console:role.read',
      'console:role.create',
      'console:role.update',
    ],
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
      GetRoleUseCase,
      GetShippedRoleUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let getRole: GetRoleUseCase

  async function organizationWithRole(slug: string) {
    const organization = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: `Acme ${slug}`,
      slug,
    }, SYSTEM)
    const role = await database.repository('iam_role').insert({
      description: null,
      key: 'equipe-financeira',
      kind: 'organization',
      name: 'Equipe Financeira',
      organization_id: organization.organization_id,
    }, SYSTEM)
    const permissions = await database.repository('iam_permission').findMany({ ...SYSTEM,
      where: (fields, { inArray }) =>
        inArray(fields.key, [
          'console:member.read',
          'console:profile.read',
        ]),
    })

    await database.repository('iam_role_permission').insertMany(
      permissions.map((permission) => ({
        permission_id: permission.permission_id,
        role_id: role.role_id,
      })),
    )

    return {
      organization,
      role,
    }
  }

  async function invite(
    organizationId: PrefixedId<'org'>,
    roleId: PrefixedId<'rol'>,
    status: 'pending' | 'revoked',
  ) {
    await database.repository('iam_invitation').insert({
      ...mockInvitedContact('bia@acme.test'),
      expires_at: new Date('2100-01-01T00:00:00.000Z'),
      organization_id: organizationId,
      role_id: roleId,
      status,
      token_hash: Invitation.hashToken(`token-${status}`),
      user_id: null,
// turystack:if workspaces
      workspace_id: null,
// turystack:end
    }, SYSTEM)
  }


  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    getRole = database.get(GetRoleUseCase)
  })

  databaseTest('reads an own role nobody holds with its grants, open to change and removal', async () => {
    const { organization, role } = await organizationWithRole('acme-a')

    await invite(organization.organization_id, role.role_id, 'revoked')

    await expect(
      getRole.execute({
        actor,
        organization_id: organization.organization_id,
        role_id: role.role_id,
      }, SYSTEM),
    ).resolves.toEqual({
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
      organization: {
        name: 'Acme acme-a',
        organization_id: organization.organization_id,
      },
      permissions: [
        'console:member.read',
        'console:profile.read',
      ],
// turystack:if content_translation
      reference: {
        description: null,
        name: 'Equipe Financeira',
      },
// turystack:end
      role_id: role.role_id,
// turystack:if content_inputs
      texts: {
        description: null,
        name: everyLanguage('Equipe Financeira'),
      },
// turystack:end
    })
  })

  databaseTest('reads a role a member holds as in use', async () => {
    const { organization, role } = await organizationWithRole('acme-a')
    const user = await database.repository('iam_user').insert({
      ...mockUserContacts('bia@acme.test'),
      locale: 'en',
      name: 'Bia Souza',
      time_zone: 'UTC',
    }, SYSTEM)

    await database.repository('iam_membership').insert({
      organization_id: organization.organization_id,
      role_id: role.role_id,
      status: 'active',
      user_id: user.user_id,
// turystack:if workspaces
      workspace_id: null,
// turystack:end
    }, SYSTEM)

    await expect(
      getRole.execute({
        actor,
        organization_id: organization.organization_id,
        role_id: role.role_id,
      }, SYSTEM),
    ).resolves.toMatchObject({
      can: {
        delete: {
          allowed: false,
          reason: 'iam.role_in_use',
        },
        update: {
          allowed: true,
        },
      },
    })
  })

  databaseTest('reads a role a pending invitation offers as in use', async () => {
    const { organization, role } = await organizationWithRole('acme-a')

    await invite(organization.organization_id, role.role_id, 'pending')

    await expect(
      getRole.execute({
        actor,
        organization_id: organization.organization_id,
        role_id: role.role_id,
      }, SYSTEM),
    ).resolves.toMatchObject({
      can: {
        delete: {
          allowed: false,
          reason: 'iam.role_in_use',
        },
      },
    })
  })

  databaseTest('reads a shipped role to any organization, closed to change', async () => {
    const { organization } = await organizationWithRole('acme-a')
    const member = await database.get(GetShippedRoleUseCase).execute({
      key: 'member',
    }, SYSTEM)

    await expect(
      getRole.execute({
        actor,
        organization_id: organization.organization_id,
        role_id: member.role_id,
      }, SYSTEM),
    ).resolves.toMatchObject({
      can: {
        update: {
          allowed: false,
          reason: 'iam.role_not_editable',
        },
      },
      key: 'member',
      kind: 'environment',
      permissions: expect.arrayContaining([
        'console:member.read',
      ]),
    })
  })

  databaseTest('refuses another organization’s role and the platform’s', async () => {
    const { role } = await organizationWithRole('acme-a')
    const { organization: other } = await organizationWithRole('acme-b')
    const operator = await database.get(GetShippedRoleUseCase).execute({
      key: 'operator',
    }, SYSTEM)

    await expect(
      getRole.execute({
        actor,
        organization_id: other.organization_id,
        role_id: role.role_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleUnavailable)
    await expect(
      getRole.execute({
        actor,
        organization_id: other.organization_id,
        role_id: operator.role_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleUnavailable)
  })
})

describe('GetRoleUseCase, for the platform, on the database', () => {
  const operator: Actor = {
    permissions: [
      'backoffice:role.read',
      'backoffice:role.update',
    ],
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
      GetRoleUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let getRole: GetRoleUseCase

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    getRole = database.get(GetRoleUseCase)
  })

  databaseTest('reads any customer’s exclusive role with its organization, open to the operator who holds none of its keys', async () => {
    const acme = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: 'Acme',
      slug: 'acme',
    }, SYSTEM)
    const role = await database.repository('iam_role').insert({
      description: null,
      key: 'financeiro',
      kind: 'organization',
      name: 'Financeiro',
      organization_id: acme.organization_id,
    }, SYSTEM)
    const permission = await database.repository('iam_permission').findFirstOrThrow(
      { ...SYSTEM,
      where: (fields, { eq }) => eq(fields.key, 'console:member.read'),
      },
      () => new Error('not seeded'),
    )

    await database.repository('iam_role_permission').insert({
      permission_id: permission.permission_id,
      role_id: role.role_id,
    })

    await expect(
      getRole.execute({
        actor: operator,
        role_id: role.role_id,
      }, SYSTEM),
    ).resolves.toMatchObject({
      can: {
        update: {
          allowed: true,
        },
      },
      organization: {
        name: 'Acme',
        organization_id: acme.organization_id,
      },
      permissions: [
        'console:member.read',
      ],
    })
  })
})
