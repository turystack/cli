import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { assert, describe, expect, it, vi } from 'vitest'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { mockMembership } from '@/entities/membership/index.js'
import { GetMembershipScopeUseCase } from '@/use-cases/membership/get-membership-scope/index.js'
import { ContextModule } from '@turystack/nestjs-context'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { SeedIam } from '@/support/iam.seed.js'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const ANA: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'
const ACME: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'

function held(
  overrides: Parameters<typeof mockMembership>[0],
  organization: {
    kind: 'customer' | 'platform'
    status: 'active' | 'suspended'
  } = {
    kind: 'customer',
    status: 'active',
  },
) {
  return Object.assign(mockMembership(overrides), {
    organization,
  })
}


function chooseScope(memberships: unknown[]) {
  const membershipRepository = fakeRepository<'iam_membership'>({
    findMany: memberships,
  })

  return {
    chooseScope: new GetMembershipScopeUseCase(membershipRepository),
    membershipRepository,
  }
}

describe('GetMembershipScopeUseCase', () => {
  it('answers the organization the person belongs to', async () => {
    const { chooseScope: choose, membershipRepository } = chooseScope([
      held({}),
    ])

    await expect(
      choose.execute({
        organization_id: ACME,
        organization_kind: 'customer',
        user_id: ANA,
      }, SYSTEM),
    ).resolves.toEqual({
      organization_id: ACME,
    })

    const [query] = vi.mocked(membershipRepository.findMany).mock.calls[0] ?? []

    expect(readQuery(query).where).toEqual({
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
            ACME,
          ],
        },
      ],
    })
  })






  it('refuses an organization the person does not belong to through this client', async () => {
    const { chooseScope: choose } = chooseScope([
      held({}, {
        kind: 'platform',
        status: 'active',
      }),
    ])

    await expect(
      choose.execute({
        organization_id: ACME,
        organization_kind: 'customer',
        user_id: ANA,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.outOfScope)
  })

  it('refuses every organization, without reading, for a client that serves none', async () => {
    const { chooseScope: choose, membershipRepository } = chooseScope([])

    await expect(
      choose.execute({
        organization_id: ACME,
        organization_kind: null,
        user_id: ANA,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.outOfScope)
    expect(membershipRepository.findMany).not.toHaveBeenCalled()
  })
})

describe('GetMembershipScopeUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      GetMembershipScopeUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let chooseScope: GetMembershipScopeUseCase

  async function shippedRole(key: string) {
    const role = await database.repository('iam_role').findFirst({ ...SYSTEM,
      where: (fields, { and, eq, isNull }) =>
        and(eq(fields.key, key), isNull(fields.organization_id)),
    })

    assert(role, `no shipped role ${key}`)

        return role.role_id
  }

  async function organization(
    slug: string,
    status: 'active' | 'suspended' = 'active',
  ) {
    const created = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: slug,
      slug,
      status,
    }, SYSTEM)

    return {
      organization_id: created.organization_id,
    }
  }

  async function join(
    userId: PrefixedId<'usr'>,
    organizationId: PrefixedId<'org'>,
  ) {
    return database.repository('iam_membership').insert({
      organization_id: organizationId,
      role_id: await shippedRole('member'),
      status: 'active',
      user_id: userId,
    }, SYSTEM)
  }


  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    chooseScope = database.get(GetMembershipScopeUseCase)
  })



  databaseTest('refuses a suspended organization, one of another kind and a membership removed', async () => {
    const ana = await database.repository('iam_user').insert({
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana Ribeiro',
    }, SYSTEM)
    const umbrella = await organization('umbrella', 'suspended')
    const hooli = await organization('hooli')

    await join(ana.user_id, umbrella.organization_id)
    const left = await join(ana.user_id, hooli.organization_id)
    await database.repository('iam_membership').softDeleteById(left.membership_id, SYSTEM)

    for (const [organizationId, organizationKind] of [
      [
        umbrella.organization_id,
        'customer',
      ],
      [
        hooli.organization_id,
        'customer',
      ],
      [
        umbrella.organization_id,
        'platform',
      ],
    ] as const) {
      await expect(
        chooseScope.execute({
          organization_id: organizationId,
          organization_kind: organizationKind,
          user_id: ana.user_id,
        }, SYSTEM),
      ).rejects.toThrow(iamExceptions.outOfScope)
    }
  })
})
