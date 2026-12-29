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

import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  mockRole,
  PLATFORM_PERMISSION_KEYS,
  type Role,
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

const ROLE_ID: PrefixedId<'rol'> = 'rol_00UTbRnXx02ycDK28bqmNXV2'

const actor: Actor = {
  permissions: [
    'backoffice:member.read',
    'backoffice:role.create',
    'backoffice:role.update',
  ],
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

const input: DeleteRoleInput = {
  actor,
  role_id: ROLE_ID,
}

function writtenRole(
  relations: {
    invitations?: {
      status: string
    }[]
    keys?: string[]
    user_roles?: unknown[]
  } = {},
): Role {
  return Object.assign(
    mockRole({
      key: 'equipe-financeira',
      audience: 'platform',
      name: 'Equipe Financeira',
      role_id: ROLE_ID,
    }),
    {
      invitations: relations.invitations ?? [],
      user_roles: relations.user_roles ?? [],
      role_permissions: (
        relations.keys ?? [
          'backoffice:member.read',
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
    findByIdOrThrow: found,
    softDeleteById: found,
  })

  return {
    deleteRole: new DeleteRoleUseCase(roleRepository, publisherService),
    roleRepository,
  }
}

describe('DeleteRoleUseCase', () => {
  it('removes a role nobody holds or is offered', async () => {
    const { deleteRole: remove, roleRepository } = deleteRole(
      writtenRole({
        invitations: [
          {
            status: 'revoked',
          },
        ],
      }),
    )

    await remove.execute(input, SYSTEM)

    const [id, , query] =
      vi.mocked(roleRepository.findByIdOrThrow).mock.calls[0] ?? []

    expect(id).toBe(ROLE_ID)
    expect(query?.with).toMatchObject({
      invitations: {
        columns: {
          status: true,
        },
      },
      user_roles: {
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
        user_roles: [
          {
            user_role_id: 'uro_00UTbSdqC02wF1qAH06PRpRo',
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
      writtenRole(relations),
    )

    await expect(remove.execute(input, SYSTEM)).rejects.toThrow(iamExceptions.roleInUse)
    expect(roleRepository.softDeleteById).not.toHaveBeenCalled()
  })

  it('refuses a role granting a key the actor lacks', async () => {
    const { deleteRole: remove, roleRepository } = deleteRole(
      writtenRole({
        keys: [
          'backoffice:user.read',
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
        user_roles: [],
        role_permissions: [],
      }),
    )

    await expect(remove.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.roleNotEditable,
    )
    expect(roleRepository.softDeleteById).not.toHaveBeenCalled()
  })

  it('refuses a role that does not exist', async () => {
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

  async function person(email: string) {
    return database.repository('iam_user').insert({
      ...mockUserContacts(email),
      name: email.split('@')[0] ?? email,
    }, SYSTEM)
  }

  async function writtenRole(name: string) {
    return database.repository('iam_role').insert({
      audience: 'platform',
      description: null,
      key: name.toLowerCase(),
      name,
    }, SYSTEM)
  }

  const actor: Actor = {
    permissions: PLATFORM_PERMISSION_KEYS,
    user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    deleteRole = database.get(DeleteRoleUseCase)
  })

  databaseTest('soft deletes a written role nobody holds', async () => {
    const role = await writtenRole('Financeiro')

    const roleDeleted = await deleteRole.execute({
      actor,
      role_id: role.role_id,
    }, SYSTEM)

    expect(roleDeleted.role_id).toBe(role.role_id)
    expect(await database.repository('iam_role').findById(role.role_id, SYSTEM)).toBeUndefined()
  })

  databaseTest('refuses a role a member holds, and one the product ships', async () => {
    const held = await writtenRole('Financeiro')
    const ana = await person('ana@acme.test')
    const operator = await database.repository('iam_role').findFirstOrThrow(
      {
        ...SYSTEM,
        where: (fields, { eq }) => eq(fields.key, 'operator'),
      },
      () => new Error('not seeded'),
    )

    await database.repository('iam_user_role').insert({
      audience: 'platform',
      role_id: held.role_id,
      user_id: ana.user_id,
    }, SYSTEM)

    await expect(
      deleteRole.execute({
        actor,
        role_id: held.role_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleInUse)
    await expect(
      deleteRole.execute({
        actor,
        role_id: operator.role_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleNotEditable)
    expect(await database.repository('iam_role').findById(held.role_id, SYSTEM)).toMatchObject({
      key: 'financeiro',
    })
  })
})
