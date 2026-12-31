// turystack:file-if company && open_sign_up && sign_in_social
import type { PrefixedId } from '@turystack/fields'
import { assert, describe, expect, it, vi } from 'vitest'

import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { mockUserContacts } from '@/entities/user/index.js'
import { SeedIam } from '@/support/iam.seed.js'

import { mockMembership } from '@/entities/membership/index.js'
import { ListMembershipsByUserIdUseCase } from '@/use-cases/membership/list-memberships-by-user-id/index.js'

const SYSTEM = {
  reader: systemReader(),
}

const ANA: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'

describe('ListMembershipsByUserIdUseCase', () => {
  it('reads every membership of the person', async () => {
    const membership = mockMembership()
    const membershipRepository = fakeRepository<'iam_membership'>({
      findMany: [
        membership,
      ],
    })

    await expect(
      new ListMembershipsByUserIdUseCase(membershipRepository).execute({
        user_id: ANA,
      }, SYSTEM),
    ).resolves.toEqual([
      membership,
    ])
    expect(
      readQuery(vi.mocked(membershipRepository.findMany).mock.calls[0]?.[0])
        .where,
    ).toEqual({
      eq: [
        'user_id',
        ANA,
      ],
    })
  })

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ListMembershipsByUserIdUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase

  databaseTest.beforeEach(({ database: caseDatabase }) => {
    database = caseDatabase
  })

  function person(email: string) {
    return database.repository('iam_user').insert({
      ...mockUserContacts(email),
      name: email,
    }, SYSTEM)
  }

  async function memberOf(
    userId: PrefixedId<'usr'>,
    slug: string,
    status: 'active' | 'suspended' = 'active',
  ) {
    const role = await database.repository('iam_role').findFirst({ ...SYSTEM,
      where: (fields, { and, eq, isNull }) =>
        and(eq(fields.key, 'member'), isNull(fields.organization_id)),
    })

    assert(role, 'no shipped role member')

    const organization = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: slug,
      slug,
      status,
// turystack:if workspaces
      workspace_mode: 'multi',
// turystack:end
    }, SYSTEM)

    return database.repository('iam_membership').insert({
      organization_id: organization.organization_id,
      role_id: role.role_id,
      status: 'active',
      user_id: userId,
    }, SYSTEM)
  }

  databaseTest('answers the person’s memberships, one of a suspended organization included, never a removed one nor anybody else’s', async () => {
    const ana = await person('ana@acme.test')
    const bia = await person('bia@acme.test')
    const acme = await memberOf(ana.user_id, 'acme')
    const hooli = await memberOf(ana.user_id, 'hooli')
    const umbrella = await memberOf(ana.user_id, 'umbrella', 'suspended')

    await memberOf(bia.user_id, 'globex')
    await database.repository('iam_membership').softDeleteById(hooli.membership_id, SYSTEM)

    const memberships = await database.get(ListMembershipsByUserIdUseCase).execute({
      user_id: ana.user_id,
    }, SYSTEM)

    expect(memberships.map((membership) => membership.membership_id).sort()).toEqual(
      [
        acme.membership_id,
        umbrella.membership_id,
      ].sort(),
    )
  })
})
