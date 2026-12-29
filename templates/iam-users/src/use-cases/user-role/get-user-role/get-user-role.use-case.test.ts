import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'

import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'

import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { SeedIam } from '@/support/iam.seed.js'

import { iamTables } from '@/database.tables.js'
import { PLATFORM_PERMISSION_KEYS, type Role } from '@/entities/role/index.js'
import { MEMBER_RELATIONS, mockUserRole } from '@/entities/user-role/index.js'
import { GetUserRoleUseCase } from '@/use-cases/user-role/get-user-role/index.js'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}

const USER_ROLE_ID: PrefixedId<'uro'> = 'uro_00UTbSdqC02wF1qAH06PRpRo'
const ANA: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'

const LEAD: Actor = {
  permissions: PLATFORM_PERMISSION_KEYS,
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7Ob',
}

function operatorWithRelations(holders: number) {
  return Object.assign(mockUserRole(), {
    role: {
      key: 'operator',
      name: 'Operator',
      role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
      role_permissions: PLATFORM_PERMISSION_KEYS.map((key) => ({
        permission: {
          key,
        },
      })),
      user_roles: Array.from(
        {
          length: holders,
        },
        () => ({
          user_role_id: USER_ROLE_ID,
        }),
      ),
    },
    user: {
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana Ribeiro',
      user_id: ANA,
    },
  })
}

describe('GetUserRoleUseCase', () => {
  it('describes the member of the team with what the actor may do to them', async () => {
    const userRoleRepository = fakeRepository<'iam_user_role'>({
      findFirstOrThrow: operatorWithRelations(1),
    })
    const getMember = new GetUserRoleUseCase(userRoleRepository)

    const member = await getMember.execute(
      {
        actor: LEAD,
        user_role_id: USER_ROLE_ID,
      },
      SYSTEM,
    )

    const [query, notFound] =
      vi.mocked(userRoleRepository.findFirstOrThrow).mock.calls[0] ?? []

    expect(member).toMatchObject({
      role: {
        key: 'operator',
        name: 'Operator',
      },
      user: {
// turystack:if email_required
        email: 'ana@acme.test',
// turystack:else
        ...mockUserContacts('ana@acme.test'),
// turystack:end
        name: 'Ana Ribeiro',
      },
      user_role_id: USER_ROLE_ID,
    })
    expect(member.can.delete).toEqual({
      allowed: false,
      reason: iamExceptions.lastOperator.code,
    })
    expect(readQuery(query).where).toEqual({
      and: [
        {
          eq: [
            'user_role_id',
            USER_ROLE_ID,
          ],
        },
        {
          eq: [
            'audience',
            'platform',
          ],
        },
      ],
    })
    expect(query?.with).toBe(MEMBER_RELATIONS)
    expect((notFound as () => Error)()).toBeInstanceOf(
      iamExceptions.memberNotFound,
    )
  })

  it('lets the actor remove one of several operators', async () => {
    const userRoleRepository = fakeRepository<'iam_user_role'>({
      findFirstOrThrow: operatorWithRelations(2),
    })
    const getMember = new GetUserRoleUseCase(userRoleRepository)

    const member = await getMember.execute(
      {
        actor: LEAD,
        user_role_id: USER_ROLE_ID,
      },
      SYSTEM,
    )

    expect(member.can.delete).toMatchObject({
      allowed: true,
    })
  })
})

describe('GetUserRoleUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      GetUserRoleUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let getMember: GetUserRoleUseCase

  async function shippedRole(key: string) {
    return database.repository('iam_role').findFirstOrThrow(
      {
        ...SYSTEM,
        where: (fields, { eq }) => eq(fields.key, key),
      },
      () => new Error(`no shipped role ${key}`),
    )
  }

  async function supportRole() {
    return database.repository('iam_role').insert(
      {
        audience: 'platform',
        key: 'suporte',
        name: 'Suporte',
      },
      SYSTEM,
    )
  }

  async function person(email: string) {
    return database.repository('iam_user').insert(
      {
        ...mockUserContacts(email),
        name: email.split('@')[0] ?? email,
      },
      SYSTEM,
    )
  }

  async function holding(role: Pick<Role, 'audience' | 'role_id'>, email: string) {
    const user = await person(email)

    return database.repository('iam_user_role').insert(
      {
        audience: role.audience,
        role_id: role.role_id,
        user_id: user.user_id,
      },
      SYSTEM,
    )
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    getMember = database.get(GetUserRoleUseCase)
  })

  databaseTest('reads the member with their person, their role’s grants and who else holds it', async () => {
    const operator = await shippedRole('operator')
    const ana = await holding(operator, 'ana@acme.test')
    const bia = await holding(await supportRole(), 'bia@acme.test')
    const gone = await holding(operator, 'caio@acme.test')

    await database
      .repository('iam_user_role')
      .softDeleteById(gone.user_role_id, SYSTEM)

    const last = await getMember.execute(
      {
        actor: {
          permissions: PLATFORM_PERMISSION_KEYS,
          user_id: bia.user_id,
        },
        user_role_id: ana.user_role_id,
      },
      SYSTEM,
    )
    const member = await getMember.execute(
      {
        actor: {
          permissions: PLATFORM_PERMISSION_KEYS,
          user_id: ana.user_id,
        },
        user_role_id: bia.user_role_id,
      },
      SYSTEM,
    )

    expect(last).toMatchObject({
      role: {
        key: 'operator',
        role_id: operator.role_id,
      },
      user: {
// turystack:if email_required
        email: 'ana@acme.test',
// turystack:else
        ...mockUserContacts('ana@acme.test'),
// turystack:end
        user_id: ana.user_id,
      },
    })
    expect(last.can.delete).toEqual({
      allowed: false,
      reason: iamExceptions.lastOperator.code,
    })
    expect(member.can.delete).toMatchObject({
      allowed: true,
    })
  })

  databaseTest('answers not found for the role of a customer', async () => {
    const customer = await holding(await shippedRole('customer'), 'ana@acme.test')

    await expect(
      getMember.execute(
        {
          actor: LEAD,
          user_role_id: customer.user_role_id,
        },
        SYSTEM,
      ),
    ).rejects.toThrow(iamExceptions.memberNotFound)
  })
})
