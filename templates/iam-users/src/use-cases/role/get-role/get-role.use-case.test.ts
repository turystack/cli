import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { fakeRepository } from '@turystack/nestjs-database/testing'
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

const ROLE_ID: PrefixedId<'rol'> = 'rol_00UTbRnXx02ycDK28bqmNXV2'

const actor: Actor = {
  permissions: [
    'backoffice:member.read',
    'backoffice:role.read',
  ],
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

const input: GetRoleInput = {
  actor,
  role_id: ROLE_ID,
}

function getRole(findByIdOrThrow: unknown) {
  const roleRepository = fakeRepository<'iam_role'>({
    findByIdOrThrow,
  })

  return {
    getRole: new GetRoleUseCase(roleRepository),
    roleRepository,
  }
}

describe('GetRoleUseCase', () => {
  it('reads a role with its grants and whether anyone holds it, in one statement', async () => {
    const { getRole: get, roleRepository } = getRole(
      Object.assign(
        mockRole({
          key: 'equipe-financeira',
          audience: 'platform',
          name: 'Equipe Financeira',
          role_id: ROLE_ID,
        }),
        {
          invitations: [],
          user_roles: [
            {
              user_role_id: 'uro_00UTbSdqC02wF1qAH06PRpRo',
            },
          ],
          role_permissions: [
            {
              permission: {
                key: 'backoffice:role.read',
              },
            },
            {
              permission: {
                key: 'backoffice:member.read',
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
    const [id, , query] =
      vi.mocked(roleRepository.findByIdOrThrow).mock.calls[0] ?? []

    expect(id).toBe(ROLE_ID)
    expect(query?.with).toEqual({
      invitations: {
        columns: {
          status: true,
        },
      },
      user_roles: {
        columns: {
          user_role_id: true,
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
      description: 'Operates the platform.',
      key: 'equipe-financeira',
      audience: 'platform',
      name: 'Equipe Financeira',
      permissions: [
        'backoffice:member.read',
        'backoffice:role.read',
      ],
// turystack:if content_translation
      reference: {
        description: 'Operates the platform.',
        name: 'Equipe Financeira',
      },
// turystack:end
      role_id: ROLE_ID,
// turystack:if content_inputs
      texts: {
        description: everyLanguage(
          'Operates the platform.',
        ),
        name: everyLanguage('Equipe Financeira'),
      },
// turystack:end
    })
  })

  it('refuses a role that does not exist', async () => {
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
      'backoffice:member.read',
      'backoffice:profile.read',
      'backoffice:profile.update',
      'backoffice:role.read',
      'backoffice:role.create',
      'backoffice:role.update',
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

  async function writtenRole() {
    const role = await database.repository('iam_role').insert({
      audience: 'platform',
      description: null,
      key: 'equipe-financeira',
      name: 'Equipe Financeira',
    }, SYSTEM)
    const permissions = await database.repository('iam_permission').findMany({ ...SYSTEM,
      where: (fields, { inArray }) =>
        inArray(fields.key, [
          'backoffice:member.read',
          'backoffice:profile.read',
        ]),
    })

    await database.repository('iam_role_permission').insertMany(
      permissions.map((permission) => ({
        permission_id: permission.permission_id,
        role_id: role.role_id,
      })),
    )

    return role
  }

  async function invite(
    roleId: PrefixedId<'rol'>,
    status: 'pending' | 'revoked',
  ) {
    await database.repository('iam_invitation').insert({
      ...mockInvitedContact('bia@acme.test'),
      expires_at: new Date('2100-01-01T00:00:00.000Z'),
      role_id: roleId,
      status,
      token_hash: Invitation.hashToken(`token-${status}`),
      user_id: null,
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    getRole = database.get(GetRoleUseCase)
  })

  databaseTest('reads an written role nobody holds with its grants, open to change and removal', async () => {
    const role = await writtenRole()

    await invite(role.role_id, 'revoked')

    await expect(
      getRole.execute({
        actor,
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
      audience: 'platform',
      name: 'Equipe Financeira',
      permissions: [
        'backoffice:member.read',
        'backoffice:profile.read',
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
    const role = await writtenRole()
    const user = await database.repository('iam_user').insert({
      ...mockUserContacts('bia@acme.test'),
      locale: 'en',
      name: 'Bia Souza',
      time_zone: 'UTC',
    }, SYSTEM)

    await database.repository('iam_user_role').insert({
      audience: 'platform',
      role_id: role.role_id,
      user_id: user.user_id,
    }, SYSTEM)

    await expect(
      getRole.execute({
        actor,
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
    const role = await writtenRole()

    await invite(role.role_id, 'pending')

    await expect(
      getRole.execute({
        actor,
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

  databaseTest('reads the roles the product ships, closed to change', async () => {
    for (const key of [
      'customer',
      'operator',
    ]) {
      const shipped = await database.get(GetShippedRoleUseCase).execute({
        key,
      }, SYSTEM)

      await expect(
        getRole.execute({
          actor,
          role_id: shipped.role_id,
        }, SYSTEM),
      ).resolves.toMatchObject({
        audience: key === 'customer' ? 'customer' : 'platform',
        can: {
          update: {
            allowed: false,
            reason: 'iam.role_not_editable',
          },
        },
        key,
      })
    }
  })
})
