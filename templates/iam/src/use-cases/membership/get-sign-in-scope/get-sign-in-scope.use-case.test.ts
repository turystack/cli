// turystack:file-if workspaces
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { assert, describe, expect, it, vi } from 'vitest'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { mockMembership } from '@/entities/membership/index.js'
import { GetSignInScopeUseCase } from '@/use-cases/membership/get-sign-in-scope/index.js'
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
const GLOBEX: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmz'
const WORKSPACE_ID: PrefixedId<'wks'> = 'wks_00UTbSSHa02u9JdR1lZSjsKO'

function held(
  overrides: Parameters<typeof mockMembership>[0],
  organization: {
    kind: 'customer' | 'platform'
    status: 'active' | 'suspended'
  } | null = {
    kind: 'customer',
    status: 'active',
  },
) {
  return Object.assign(mockMembership(overrides), {
    organization,
  })
}

function resolveSignIn(memberships: unknown[]) {
  const membershipRepository = fakeRepository<'iam_membership'>({
    findMany: memberships,
  })

  return {
    membershipRepository,
    resolveSignIn: new GetSignInScopeUseCase(membershipRepository),
  }
}

describe('GetSignInScopeUseCase', () => {
  it('lands in the only organization the client serves, on the workspace the membership covers', async () => {
    const { membershipRepository, resolveSignIn: resolve } = resolveSignIn([
      held({
        workspace_id: WORKSPACE_ID,
      }),
      held(
        {
          organization_id: GLOBEX,
        },
        {
          kind: 'platform',
          status: 'active',
        },
      ),
    ])

    await expect(
      resolve.execute({
        organization_kind: 'customer',
        user_id: ANA,
      }, SYSTEM),
    ).resolves.toEqual({
      choose: false,
      organization_id: ACME,
      workspace_id: WORKSPACE_ID,
    })

    const query = readQuery(
      vi.mocked(membershipRepository.findMany).mock.calls[0]?.[0],
    )

    expect(query.where).toEqual({
      eq: [
        'user_id',
        ANA,
      ],
    })
    expect(query.orderBy).toEqual({
      asc: 'created_at',
    })
  })

  it('asks the person to choose when the client serves several of their organizations', async () => {
    const { resolveSignIn: resolve } = resolveSignIn([
      held({}),
      held({
        organization_id: GLOBEX,
      }),
    ])

    await expect(
      resolve.execute({
        organization_kind: 'customer',
        user_id: ANA,
      }, SYSTEM),
    ).resolves.toEqual({
      choose: true,
      organization_id: null,
      workspace_id: null,
    })
  })

  it('signs in with no organization when none the client serves is active', async () => {
    const { resolveSignIn: resolve } = resolveSignIn([
      held({
        status: 'suspended',
      }),
      held(
        {
          organization_id: GLOBEX,
        },
        {
          kind: 'customer',
          status: 'suspended',
        },
      ),
    ])

    await expect(
      resolve.execute({
        organization_kind: 'customer',
        user_id: ANA,
      }, SYSTEM),
    ).resolves.toEqual({
      choose: false,
      organization_id: null,
      workspace_id: null,
    })
  })

  it('refuses the backoffice to a person who holds no platform membership, a customer included', async () => {
    const { resolveSignIn: resolve } = resolveSignIn([
      held({}),
      held(
        {
          organization_id: GLOBEX,
        },
        {
          kind: 'platform',
          status: 'suspended',
        },
      ),
    ])

    await expect(
      resolve.execute({
        organization_kind: 'platform',
        user_id: ANA,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.operatorRequired)
  })

  it('reads nothing for a client that serves no organization', async () => {
    const { membershipRepository, resolveSignIn: resolve } = resolveSignIn([])

    await expect(
      resolve.execute({
        organization_kind: null,
        user_id: ANA,
      }, SYSTEM),
    ).resolves.toEqual({
      choose: false,
      organization_id: null,
      workspace_id: null,
    })
    expect(membershipRepository.findMany).not.toHaveBeenCalled()
  })
})

describe('GetSignInScopeUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      GetSignInScopeUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let resolveSignIn: GetSignInScopeUseCase

  async function shippedRole(key: string) {
    const role = await database.repository('iam_role').findFirst({ ...SYSTEM,
      where: (fields, { and, eq, isNull }) =>
        and(eq(fields.key, key), isNull(fields.organization_id)),
    })

    assert(role, `no shipped role ${key}`)

        return role.role_id
  }

  async function memberOf(
    userId: PrefixedId<'usr'>,
    slug: string,
    {
      status = 'active',
      workspace = false,
    }: {
      status?: 'active' | 'suspended'
      workspace?: boolean
    } = {},
  ) {
    const organization = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: slug,
      slug,
      status,
      workspace_mode: 'multi',
    }, SYSTEM)
    const landing = await database.repository('iam_workspace').insert({
      is_default: true,
      name: slug,
      organization_id: organization.organization_id,
      slug: 'default',
    }, SYSTEM)
    const membership = await database.repository('iam_membership').insert({
      organization_id: organization.organization_id,
      role_id: await shippedRole('member'),
      status: 'active',
      user_id: userId,
      workspace_id: workspace ? landing.workspace_id : null,
    }, SYSTEM)

    return {
      membership_id: membership.membership_id,
      organization_id: organization.organization_id,
      workspace_id: landing.workspace_id,
    }
  }


  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    resolveSignIn = database.get(GetSignInScopeUseCase)
  })

  databaseTest('lands in the one active organization the client serves, ignoring suspended and removed ones', async () => {
    const ana = await database.repository('iam_user').insert({
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana Ribeiro',
    }, SYSTEM)
    const acme = await memberOf(ana.user_id, 'acme', {
      workspace: true,
    })
    await memberOf(ana.user_id, 'umbrella', {
      status: 'suspended',
    })
    const hooli = await memberOf(ana.user_id, 'hooli')
    await database.repository('iam_membership').softDeleteById(hooli.membership_id, SYSTEM)

    await expect(
      resolveSignIn.execute({
        organization_kind: 'customer',
        user_id: ana.user_id,
      }, SYSTEM),
    ).resolves.toEqual({
      choose: false,
      organization_id: acme.organization_id,
      workspace_id: acme.workspace_id,
    })
    await expect(
      resolveSignIn.execute({
        organization_kind: 'platform',
        user_id: ana.user_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.operatorRequired)
  })

  databaseTest('asks to choose between two active organizations', async () => {
    const ana = await database.repository('iam_user').insert({
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana Ribeiro',
    }, SYSTEM)
    await memberOf(ana.user_id, 'acme')
    await memberOf(ana.user_id, 'globex')

    await expect(
      resolveSignIn.execute({
        organization_kind: 'customer',
        user_id: ana.user_id,
      }, SYSTEM),
    ).resolves.toEqual({
      choose: true,
      organization_id: null,
      workspace_id: null,
    })
  })
})
