// turystack:file-if company
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { SeedIam } from '@/support/iam.seed.js'

import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'

import { mockMembership } from '@/entities/membership/index.js'
import { FindMembershipUseCase } from '@/use-cases/membership/find-membership/index.js'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'
const ANA: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'

describe('FindMembershipUseCase', () => {
  it('reads the person’s membership in the organization', async () => {
    const membershipRepository = fakeRepository<'iam_membership'>({
      findFirst: mockMembership(),
    })
    const findMembership = new FindMembershipUseCase(membershipRepository)

    await expect(
      findMembership.execute({
        organization_id: ORGANIZATION_ID,
        user_id: ANA,
      }, SYSTEM),
    ).resolves.toEqual(mockMembership())
    expect(
      readQuery(vi.mocked(membershipRepository.findFirst).mock.calls[0]?.[0])
        .where,
    ).toEqual({
      and: [
        {
          eq: [
            'user_id',
            ANA,
          ],
        },
        {
          eq: [
            'organization_id',
            ORGANIZATION_ID,
          ],
        },
      ],
    })
  })

  it('answers nothing for a person outside the organization', async () => {
    const membershipRepository = fakeRepository<'iam_membership'>({
      findFirst: undefined,
    })
    const findMembership = new FindMembershipUseCase(membershipRepository)

    await expect(
      findMembership.execute({
        organization_id: ORGANIZATION_ID,
        user_id: ANA,
      }, SYSTEM),
    ).resolves.toBeUndefined()
  })
})

describe('FindMembershipUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      FindMembershipUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let findMembership: FindMembershipUseCase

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

  async function shippedRole(key: string) {
    const role = await database.repository('iam_role').findFirstOrThrow(
      { ...SYSTEM,
        where: (fields, { and, eq, isNull }) =>
          and(eq(fields.key, key), isNull(fields.organization_id)),
      },
      () => new Error(`no shipped role ${key}`),
    )

    return role.role_id
  }

  async function member(
    organizationId: PrefixedId<'org'>,
    email: string,
// turystack:if workspaces
    workspaceId: PrefixedId<'wks'> | null = null,
// turystack:end
  ) {
    const user = await person(email)

    return database.repository('iam_membership').insert({
      organization_id: organizationId,
      role_id: await shippedRole('member'),
      status: 'active',
      user_id: user.user_id,
// turystack:if workspaces
      workspace_id: workspaceId,
// turystack:end
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    findMembership = database.get(FindMembershipUseCase)
  })

  databaseTest('finds the person’s membership in that organization only, and none once removed', async () => {
    const acme = await organization('acme')
    const globex = await organization('globex')
    const held = await member(acme.organization_id, 'ana@acme.test')

    expect(
      await findMembership.execute({
        organization_id: acme.organization_id,
        user_id: held.user_id,
      }, SYSTEM),
    ).toMatchObject({
      membership_id: held.membership_id,
    })
    expect(
      await findMembership.execute({
        organization_id: globex.organization_id,
        user_id: held.user_id,
      }, SYSTEM),
    ).toBeUndefined()

    await database.repository('iam_membership').softDeleteById(held.membership_id, SYSTEM)

    expect(
      await findMembership.execute({
        organization_id: acme.organization_id,
        user_id: held.user_id,
      }, SYSTEM),
    ).toBeUndefined()
  })
})
