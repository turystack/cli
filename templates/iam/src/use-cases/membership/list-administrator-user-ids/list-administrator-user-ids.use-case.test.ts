// turystack:file-if company
import { systemReader } from '@turystack/nestjs-context'
import { ContextModule } from '@turystack/nestjs-context'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { describe, expect, it, vi } from 'vitest'

import { databaseRelations, databaseSchema } from '__SCOPE__/database'

import { SeedIam } from '@/support/iam.seed.js'

import { iamTables } from '@/database.tables.js'
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
import { ListAdministratorUserIdsUseCase } from '@/use-cases/membership/list-administrator-user-ids/index.js'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const ORGANIZATION_ID = 'org_00UTbS6uO030GzsnP45TGzmy' as const
// turystack:if workspaces
const WORKSPACE_ID = 'wks_00UTbS6uO030GzsnP45TGzmy' as const
// turystack:end

function link(
  userId: string,
  key: string,
  organizationId: string | null = null,
) {
  return {
    role: {
      key,
      organization_id: organizationId,
    },
    user_id: userId,
  }
}

describe('ListAdministratorUserIdsUseCase', () => {
// turystack:if workspaces
  it('answers the owners and admins of the shipped roles, each person once, never an own role of the same key', async () => {
    const membershipRepository = fakeRepository<'iam_membership'>({
      findMany: [
        link('usr_ana', 'owner'),
        link('usr_ana', 'owner'),
        link('usr_bia', 'admin'),
        link('usr_caio', 'member'),
        link('usr_davi', 'owner', ORGANIZATION_ID),
        {
          role: null,
          user_id: 'usr_eva',
        },
      ],
    })

    await expect(
      new ListAdministratorUserIdsUseCase(membershipRepository).execute({
        organization_id: ORGANIZATION_ID,
      }, SYSTEM),
    ).resolves.toEqual([
      'usr_ana',
      'usr_bia',
    ])
  })

  it.each([
    [
      'organization_id',
      {
        organization_id: ORGANIZATION_ID,
      },
      ORGANIZATION_ID,
    ],
    [
      'workspace_id',
      {
        workspace_id: WORKSPACE_ID,
      },
      WORKSPACE_ID,
    ],
  ] as const)('reads only the active links of the %s asked', async (column, input, id) => {
    const membershipRepository = fakeRepository<'iam_membership'>({
      findMany: [],
    })

    await new ListAdministratorUserIdsUseCase(membershipRepository).execute(input, SYSTEM)

    expect(
      readQuery(vi.mocked(membershipRepository.findMany).mock.calls[0]?.[0])
        .where,
    ).toEqual({
      and: [
        {
          eq: [
            column,
            id,
          ],
        },
        {
          eq: [
            'status',
            'active',
          ],
        },
      ],
    })
  })
// turystack:else
  it('answers the owners and admins of the shipped roles, never an own role of the same key', async () => {
    const membershipRepository = fakeRepository<'iam_membership'>({
      findMany: [
        link('usr_ana', 'owner'),
        link('usr_bia', 'admin'),
        link('usr_caio', 'member'),
        link('usr_davi', 'owner', ORGANIZATION_ID),
        {
          role: null,
          user_id: 'usr_eva',
        },
      ],
    })

    await expect(
      new ListAdministratorUserIdsUseCase(membershipRepository).execute({
        organization_id: ORGANIZATION_ID,
      }, SYSTEM),
    ).resolves.toEqual([
      'usr_ana',
      'usr_bia',
    ])
  })

  it('reads only the active links of the organization asked', async () => {
    const membershipRepository = fakeRepository<'iam_membership'>({
      findMany: [],
    })

    await new ListAdministratorUserIdsUseCase(membershipRepository).execute({
      organization_id: ORGANIZATION_ID,
    }, SYSTEM)

    expect(
      readQuery(vi.mocked(membershipRepository.findMany).mock.calls[0]?.[0])
        .where,
    ).toEqual({
      and: [
        {
          eq: [
            'organization_id',
            ORGANIZATION_ID,
          ],
        },
        {
          eq: [
            'status',
            'active',
          ],
        },
      ],
    })
  })
// turystack:end
})

describe('ListAdministratorUserIdsUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      GetShippedRoleUseCase,
      ListAdministratorUserIdsUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database: DatabaseCase) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  databaseTest('answers who runs the organization by an active link, never a member, a suspended link nor another organization', async ({ database }) => {
    const roleOf = async (key: 'admin' | 'member' | 'owner') => {
      const role = await database.get(GetShippedRoleUseCase).execute({
        key,
      }, SYSTEM)

      return role.role_id
    }
    const organizationOf = async (slug: string) => {
      const organization = await database
        .repository('iam_organization')
        .insert({
          kind: 'customer',
          name: slug,
          slug,
        }, SYSTEM)

      return organization.organization_id
    }
    const acme = await organizationOf('acme')
    const other = await organizationOf('other')
    const personIn = async (
      name: string,
      organizationId: typeof acme,
      key: 'admin' | 'member' | 'owner',
      status: 'active' | 'suspended' = 'active',
    ) => {
      const person = await database.repository('iam_user').insert({
        ...mockUserContacts(`${name}@acme.test`),
        name,
      }, SYSTEM)

      await database.repository('iam_membership').insert({
        organization_id: organizationId,
        role_id: await roleOf(key),
        status,
        user_id: person.user_id,
// turystack:if workspaces
        workspace_id: null,
// turystack:end
      }, SYSTEM)

      return person.user_id
    }
    const ana = await personIn('ana', acme, 'owner')
    const bia = await personIn('bia', acme, 'admin')

    await personIn('caio', acme, 'member')
    await personIn('davi', acme, 'owner', 'suspended')
    await personIn('eva', other, 'owner')

    const administrators = await database
      .get(ListAdministratorUserIdsUseCase)
      .execute({
        organization_id: acme,
      }, SYSTEM)

    expect(administrators.sort()).toEqual(
      [
        ana,
        bia,
      ].sort(),
    )
  })
})
