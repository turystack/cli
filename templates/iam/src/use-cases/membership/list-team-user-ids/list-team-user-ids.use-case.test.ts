// turystack:file-if company
import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'

import { ContextModule } from '@turystack/nestjs-context'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

import { databaseRelations, databaseSchema } from '__SCOPE__/database'

import { SeedIam } from '@/support/iam.seed.js'

import { iamTables } from '@/database.tables.js'
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
import { ListTeamUserIdsUseCase } from '@/use-cases/membership/list-team-user-ids/index.js'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


// turystack:if workspaces
const WORKSPACE_ID = 'wks_00UTbS6uO030GzsnP45TGzmy' as const
// turystack:else

const ORGANIZATION_ID = 'org_00UTbS6uO030GzsnP45TGzmy' as const
// turystack:end

function link(userId: string, ...keys: string[]) {
  return {
    role: {
      role_permissions: keys.map((key) => ({
        permission: {
          key,
        },
      })),
    },
    user_id: userId,
  }
}

describe('ListTeamUserIdsUseCase', () => {
// turystack:if workspaces
  it('answers the whole team once each when no permission is asked', async () => {
    const membershipRepository = fakeRepository<'iam_membership'>({
      findMany: [
        link('usr_ana'),
        link('usr_ana'),
        link('usr_bia'),
      ],
    })

    await expect(
      new ListTeamUserIdsUseCase(membershipRepository).execute({
        permission: null,
        workspace_id: WORKSPACE_ID,
      }, SYSTEM),
    ).resolves.toEqual([
      'usr_ana',
      'usr_bia',
    ])
    expect(
      readQuery(vi.mocked(membershipRepository.findMany).mock.calls[0]?.[0])
        .where,
    ).toEqual({
      and: [
        {
          eq: [
            'workspace_id',
            WORKSPACE_ID,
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
  it('answers the whole team when no permission is asked', async () => {
    const membershipRepository = fakeRepository<'iam_membership'>({
      findMany: [
        link('usr_ana'),
        link('usr_bia'),
      ],
    })

    await expect(
      new ListTeamUserIdsUseCase(membershipRepository).execute({
        organization_id: ORGANIZATION_ID,
        permission: null,
      }, SYSTEM),
    ).resolves.toEqual([
      'usr_ana',
      'usr_bia',
    ])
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

  it('leaves out who does not hold the permission, and a link whose role is gone', async () => {
    const membershipRepository = fakeRepository<'iam_membership'>({
      findMany: [
        link('usr_ana', 'console:member.read'),
        link('usr_bia', 'console:role.read'),
        {
          role: null,
          user_id: 'usr_caio',
        },
      ],
    })

    await expect(
      new ListTeamUserIdsUseCase(membershipRepository).execute({
// turystack:if workspaces
        permission: 'console:member.read',
        workspace_id: WORKSPACE_ID,
// turystack:else
        organization_id: ORGANIZATION_ID,
        permission: 'console:member.read',
// turystack:end
      }, SYSTEM),
    ).resolves.toEqual([
      'usr_ana',
    ])
  })
})

describe('ListTeamUserIdsUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      GetShippedRoleUseCase,
      ListTeamUserIdsUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database: DatabaseCase) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  databaseTest('answers who holds the permission by an active link to the organization, never a suspended one nor one of another organization', async ({ database }) => {
    const owner = await database.get(GetShippedRoleUseCase).execute({
      key: 'owner',
    }, SYSTEM)
    const member = await database.get(GetShippedRoleUseCase).execute({
      key: 'member',
    }, SYSTEM)
    const organizationOf = (slug: string) =>
      database.repository('iam_organization').insert({
        kind: 'customer',
        name: slug,
        slug,
      }, SYSTEM)
    const acme = await organizationOf('acme')
    const other = await organizationOf('other')
    const personIn = async (
      name: string,
      organizationId: typeof acme.organization_id,
      roleId: typeof owner.role_id,
      status: 'active' | 'suspended' = 'active',
    ) => {
      const person = await database.repository('iam_user').insert({
        ...mockUserContacts(`${name}@acme.test`),
        name,
      }, SYSTEM)

      await database.repository('iam_membership').insert({
        organization_id: organizationId,
        role_id: roleId,
        status,
        user_id: person.user_id,
// turystack:if workspaces
        workspace_id: null,
// turystack:end
      }, SYSTEM)

      return person.user_id
    }
    const ana = await personIn('ana', acme.organization_id, owner.role_id)
    const bia = await personIn('bia', acme.organization_id, member.role_id)

    await personIn('caio', acme.organization_id, owner.role_id, 'suspended')
    await personIn('davi', other.organization_id, owner.role_id)

    const listTeam = database.get(ListTeamUserIdsUseCase)
    const team = await listTeam.execute({
      organization_id: acme.organization_id,
      permission: null,
    }, SYSTEM)

    expect(team.sort()).toEqual(
      [
        ana,
        bia,
      ].sort(),
    )
    await expect(
      listTeam.execute({
        organization_id: acme.organization_id,
        permission: 'console:member.invite',
      }, SYSTEM),
    ).resolves.toEqual([
      ana,
    ])
  })
})
