// turystack:file-if workspaces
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
const OPERATIONS: PrefixedId<'wks'> = 'wks_00UTbSSHa02u9JdR1lZSjsKO'
const SALES: PrefixedId<'wks'> = 'wks_00UTbSSHa02u9JdR1lZSjsKP'

function held(
  overrides: Parameters<typeof mockMembership>[0],
  workspaces: string[] = [],
  organization: {
    kind: 'customer' | 'platform'
    status: 'active' | 'suspended'
  } = {
    kind: 'customer',
    status: 'active',
  },
) {
  return Object.assign(mockMembership(overrides), {
    organization: {
      ...organization,
      workspaces: workspaces.map((workspaceId) => ({
        workspace_id: workspaceId,
      })),
    },
  })
}

function workspacesOf(query: unknown) {
  return (
    query as {
      with: {
        organization: {
          with: {
            workspaces: unknown
          }
        }
      }
    }
  ).with.organization.with.workspaces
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
  it('answers the organization and the workspace the membership covers when none is asked', async () => {
    const { chooseScope: choose, membershipRepository } = chooseScope([
      held({
        workspace_id: OPERATIONS,
      }),
    ])

    await expect(
      choose.execute({
        organization_id: ACME,
        organization_kind: 'customer',
        user_id: ANA,
      }, SYSTEM),
    ).resolves.toEqual({
      organization_id: ACME,
      workspace_id: OPERATIONS,
    })

    const [query] = vi.mocked(membershipRepository.findMany).mock.calls[0] ?? []
    const workspaces = readQuery(workspacesOf(query))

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
    expect(workspaces.where).toEqual({
      never: true,
    })
  })

  it('answers the workspace asked when it is the one the membership covers', async () => {
    const { chooseScope: choose } = chooseScope([
      held({
        workspace_id: OPERATIONS,
      }),
    ])

    await expect(
      choose.execute({
        organization_id: ACME,
        organization_kind: 'customer',
        user_id: ANA,
        workspace_id: OPERATIONS,
      }, SYSTEM),
    ).resolves.toEqual({
      organization_id: ACME,
      workspace_id: OPERATIONS,
    })
  })

  it('moves an organization-wide member into any workspace of the organization', async () => {
    const { chooseScope: choose, membershipRepository } = chooseScope([
      held(
        {
          workspace_id: null,
        },
        [
          SALES,
        ],
      ),
    ])

    await expect(
      choose.execute({
        organization_id: ACME,
        organization_kind: 'customer',
        user_id: ANA,
        workspace_id: SALES,
      }, SYSTEM),
    ).resolves.toEqual({
      organization_id: ACME,
      workspace_id: SALES,
    })

    const [query] = vi.mocked(membershipRepository.findMany).mock.calls[0] ?? []

    expect(readQuery(workspacesOf(query)).where).toEqual({
      eq: [
        'workspace_id',
        SALES,
      ],
    })
  })

  it('prefers the organization-wide membership over a workspace one', async () => {
    const { chooseScope: choose } = chooseScope([
      held(
        {
          membership_id: 'mbr_00UTbSdqC02wF1qAH06PRpRp',
          workspace_id: OPERATIONS,
        },
        [
          SALES,
        ],
      ),
      held(
        {
          workspace_id: null,
        },
        [
          SALES,
        ],
      ),
    ])

    await expect(
      choose.execute({
        organization_id: ACME,
        organization_kind: 'customer',
        user_id: ANA,
        workspace_id: SALES,
      }, SYSTEM),
    ).resolves.toEqual({
      organization_id: ACME,
      workspace_id: SALES,
    })
  })

  it('refuses a workspace outside the one a workspace member holds', async () => {
    const { chooseScope: choose } = chooseScope([
      held(
        {
          workspace_id: OPERATIONS,
        },
        [
          SALES,
        ],
      ),
    ])

    await expect(
      choose.execute({
        organization_id: ACME,
        organization_kind: 'customer',
        user_id: ANA,
        workspace_id: SALES,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.outOfScope)
  })

  it('refuses a workspace that is not the organization’s', async () => {
    const { chooseScope: choose } = chooseScope([
      held({
        workspace_id: null,
      }),
    ])

    await expect(
      choose.execute({
        organization_id: ACME,
        organization_kind: 'customer',
        user_id: ANA,
        workspace_id: SALES,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.outOfScope)
  })

  it('refuses an organization the person does not belong to through this client', async () => {
    const { chooseScope: choose } = chooseScope([
      held({}, [], {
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
      workspace_mode: 'multi',
    }, SYSTEM)
    const workspaces = []

    for (const name of [
      'default',
      'operacoes',
    ]) {
      workspaces.push(
        await database.repository('iam_workspace').insert({
          is_default: name === 'default',
          name,
          organization_id: created.organization_id,
          slug: name,
        }, SYSTEM),
      )
    }

    return {
      organization_id: created.organization_id,
      workspace_ids: workspaces.map((workspace) => workspace.workspace_id),
    }
  }

  async function join(
    userId: PrefixedId<'usr'>,
    organizationId: PrefixedId<'org'>,
    workspaceId: PrefixedId<'wks'> | null = null,
  ) {
    return database.repository('iam_membership').insert({
      organization_id: organizationId,
      role_id: await shippedRole('member'),
      status: 'active',
      user_id: userId,
      workspace_id: workspaceId,
    }, SYSTEM)
  }


  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    chooseScope = database.get(GetMembershipScopeUseCase)
  })

  databaseTest('moves an organization-wide member into a workspace of that organization, and no other', async () => {
    const ana = await database.repository('iam_user').insert({
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana Ribeiro',
    }, SYSTEM)
    const acme = await organization('acme')
    const globex = await organization('globex')
    const [, acmeOperations] = acme.workspace_ids
    const [, globexOperations] = globex.workspace_ids

    await join(ana.user_id, acme.organization_id)

    await expect(
      chooseScope.execute({
        organization_id: acme.organization_id,
        organization_kind: 'customer',
        user_id: ana.user_id,
        workspace_id: acmeOperations,
      }, SYSTEM),
    ).resolves.toEqual({
      organization_id: acme.organization_id,
      workspace_id: acmeOperations,
    })
    await expect(
      chooseScope.execute({
        organization_id: acme.organization_id,
        organization_kind: 'customer',
        user_id: ana.user_id,
        workspace_id: globexOperations,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.outOfScope)
  })

  databaseTest('keeps a workspace member in their workspace', async () => {
    const ana = await database.repository('iam_user').insert({
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana Ribeiro',
    }, SYSTEM)
    const acme = await organization('acme')
    const [landing, operations] = acme.workspace_ids

    await join(ana.user_id, acme.organization_id, operations)

    await expect(
      chooseScope.execute({
        organization_id: acme.organization_id,
        organization_kind: 'customer',
        user_id: ana.user_id,
      }, SYSTEM),
    ).resolves.toEqual({
      organization_id: acme.organization_id,
      workspace_id: operations,
    })
    await expect(
      chooseScope.execute({
        organization_id: acme.organization_id,
        organization_kind: 'customer',
        user_id: ana.user_id,
        workspace_id: landing,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.outOfScope)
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
