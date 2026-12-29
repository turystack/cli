// turystack:file-if workspaces
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { SeedIam } from '@/support/iam.seed.js'
import {
  Invitation,
  mockInvitedContact,
} from '@/entities/invitation/index.js'
import { ClockService } from '@turystack/nestjs-context'

import { ACTION_IMPACT_SAMPLE_MAX } from '@turystack/fields'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockOrganization } from '@/entities/organization/index.js'
import { GetOrganizationImpactUseCase } from '@/use-cases/organization/get-organization-impact/index.js'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'
const USER_ID: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'

function organizationWith({
  invitations = [],
  memberships = [],
  workspaces = [],
}: {
  invitations?: {
    __INVITED_CONTACT__: string
    invitation_id: PrefixedId<'ivt'>
  }[]
  memberships?: {
    membership_id: PrefixedId<'mbr'>
    user: {
      name: string
    } | null
  }[]
  workspaces?: {
    name: string
    workspace_id: PrefixedId<'wks'>
  }[]
}) {
  return Object.assign(mockOrganization(), {
    invitations,
    memberships,
    workspaces,
  })
}

async function unavailable(_id: unknown, notFound: () => Error): Promise<never> {
  throw notFound()
}

function getOrganizationImpact(organization: unknown) {
  const organizationRepository = fakeRepository<'iam_organization'>({
    findByIdOrThrow: organization,
  })

  return new GetOrganizationImpactUseCase(organizationRepository)
}

const INPUT: Parameters<GetOrganizationImpactUseCase['execute']>[0] = {
  action: 'delete' as const,
  organization_id: ORGANIZATION_ID,
  user_id: USER_ID,
}

describe('GetOrganizationImpactUseCase', () => {
  it('counts the other members, the workspaces and the pending invitations that go with it, and samples them', async () => {
    const memberships = Array.from(
      {
        length: ACTION_IMPACT_SAMPLE_MAX + 2,
      },
      (_, index): { membership_id: PrefixedId<'mbr'>; user: { name: string } | null } => ({
        membership_id: `mbr_${String(index).padStart(24, '0')}`,
        user:
          index === 0
            ? null
            : {
                name: `Person ${index}`,
              },
      }),
    )
    const impact = await getOrganizationImpact(
      organizationWith({
        invitations: [
          {
            __INVITED_CONTACT__: '__INVITED_VALUE__',
            invitation_id: 'ivt_invitation10000000000000',
          },
        ],
        memberships,
        workspaces: [
          {
            name: 'Financeiro',
            workspace_id: 'wks_workspace100000000000000',
          },
        ],
      }),
    ).execute(INPUT, SYSTEM)

    expect(impact.action).toBe('delete')
    expect(impact.blocking).toEqual([])
    expect(impact.reversible).toBe(false)
    expect(impact.notice).toBe('iam.leaves_current_organization')
    expect(impact.impacted.map((impacted) => impacted.kind)).toEqual([
      'membership',
      'workspace',
      'invitation',
    ])
    expect(impact.impacted[0]?.count).toBe(ACTION_IMPACT_SAMPLE_MAX + 2)
    expect(impact.impacted[0]?.sample).toHaveLength(ACTION_IMPACT_SAMPLE_MAX)
    expect(impact.impacted[0]?.sample[0]).toEqual({
      id: 'mbr_000000000000000000000000',
      label: 'mbr_000000000000000000000000',
    })
    expect(impact.impacted[1]?.sample).toEqual([
      {
        id: 'wks_workspace100000000000000',
        label: 'Financeiro',
      },
    ])
    expect(impact.impacted[2]?.sample).toEqual([
      {
        id: 'ivt_invitation10000000000000',
        label: '__INVITED_VALUE__',
      },
    ])
  })

  it('reaches nothing but the organization itself when nobody else is in it', async () => {
    const impact = await getOrganizationImpact(organizationWith({})).execute(
      INPUT, SYSTEM,
    )

    expect(impact.impacted).toEqual([])
    expect(impact.notice).toBe('iam.leaves_current_organization')
  })

  it('answers not found when no organization has the id', async () => {
    await expect(
      getOrganizationImpact(unavailable).execute(INPUT, SYSTEM),
    ).rejects.toThrow(iamExceptions.organizationNotFound)
  })

  it('reads the organization by its id, with the others in it, the pending invitations and the workspaces besides the default', async () => {
    const organizationRepository = fakeRepository<'iam_organization'>({
      findByIdOrThrow: organizationWith({}),
    })

    await new GetOrganizationImpactUseCase(organizationRepository).execute(INPUT, SYSTEM)

    const [id, , options] =
      vi.mocked(organizationRepository.findByIdOrThrow).mock.calls[0] ?? []
    const relations = options?.with as Record<string, unknown>

    expect(id).toBe(ORGANIZATION_ID)
    expect(readQuery(relations.memberships).where).toEqual({
      ne: [
        'user_id',
        USER_ID,
      ],
    })
    expect(readQuery(relations.invitations).where).toEqual({
      eq: [
        'status',
        'pending',
      ],
    })
    expect(readQuery(relations.workspaces).where).toEqual({
      eq: [
        'is_default',
        false,
      ],
    })
  })
})

describe('GetOrganizationImpactUseCase, on the database', () => {
  const DAY = 86_400_000

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      GetOrganizationImpactUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let getOrganizationImpact: GetOrganizationImpactUseCase

  async function organization(slug: string) {
    return database.repository('iam_organization').insert({
      kind: 'customer',
      name: `Acme ${slug}`,
      slug,
    }, SYSTEM)
  }

  async function workspaceOf(organizationId: PrefixedId<'org'>, slug: string) {
    return database.repository('iam_workspace').insert({
      is_default: false,
      name: slug,
      organization_id: organizationId,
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
    workspaceId: PrefixedId<'wks'> | null = null,
  ) {
    const user = await person(email)

    return database.repository('iam_membership').insert({
      organization_id: organizationId,
      role_id: await shippedRole('member'),
      status: 'active',
      user_id: user.user_id,
      workspace_id: workspaceId,
    }, SYSTEM)
  }

  function now() {
    return database.get(ClockService).now().getTime()
  }

  async function invited(
    organizationId: PrefixedId<'org'>,
    email: string,
    offer: {
      expires_at?: Date
      status?: 'accepted' | 'expired' | 'pending' | 'revoked'
      workspace_id?: PrefixedId<'wks'> | null
    } = {},
  ) {
    return database.repository('iam_invitation').insert({
      ...mockInvitedContact(email),
      expires_at: offer.expires_at ?? new Date(now() + DAY),
      organization_id: organizationId,
      role_id: await shippedRole('member'),
      status: offer.status ?? 'pending',
      token_hash: Invitation.hashToken(`${organizationId}:${email}`),
      user_id: null,
      workspace_id: offer.workspace_id ?? null,
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    getOrganizationImpact = database.get(GetOrganizationImpactUseCase)
  })

  databaseTest('counts the other members, the extra workspaces and the pending offers the removal takes', async () => {
    const acme = await organization('acme')
    const actor = await member(acme.organization_id, 'ana@acme.test')

    await member(acme.organization_id, 'bia@acme.test')
    await database.repository('iam_workspace').insert({
      is_default: true,
      name: 'Default',
      organization_id: acme.organization_id,
      slug: 'default',
    }, SYSTEM)
    const sales = await workspaceOf(acme.organization_id, 'sales')
    const pending = await invited(acme.organization_id, 'caio@acme.test')

    await invited(acme.organization_id, 'dora@acme.test', {
      status: 'revoked',
    })

    const impact = await getOrganizationImpact.execute({
      action: 'delete',
      organization_id: acme.organization_id,
      user_id: actor.user_id,
    }, {
        reader: {
          kind: 'team',
          organization_id: acme.organization_id,
        },
      })

    expect(impact.impacted).toEqual([
      {
        count: 1,
        kind: 'membership',
        sample: [
          {
            id: expect.any(String),
            label: 'bia',
          },
        ],
      },
      {
        count: 1,
        kind: 'workspace',
        sample: [
          {
            id: sales.workspace_id,
            label: 'sales',
          },
        ],
      },
      {
        count: 1,
        kind: 'invitation',
        sample: [
          {
            id: pending.invitation_id,
            label: Object.values(mockInvitedContact('caio@acme.test'))[0],
          },
        ],
      },
    ])
  })

  databaseTest('answers not found for an organization the session is not in', async () => {
    const acme = await organization('acme')
    const globex = await organization('globex')

    await expect(
      getOrganizationImpact.execute({
        action: 'delete',
        organization_id: globex.organization_id,
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
      }, {
        reader: {
          kind: 'team',
          organization_id: acme.organization_id,
        },
      }),
    ).rejects.toThrow(iamExceptions.organizationNotFound)
  })
})
