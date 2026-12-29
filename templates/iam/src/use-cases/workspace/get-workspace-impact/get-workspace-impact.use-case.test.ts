// turystack:file-if workspaces
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { assert, describe, expect, it, vi } from 'vitest'
import { ACTION_IMPACT_SAMPLE_MAX } from '@turystack/fields'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { mockInvitedContact } from '@/entities/invitation/index.js'
import { mockWorkspace } from '@/entities/workspace/index.js'
import { GetWorkspaceImpactUseCase } from '@/use-cases/workspace/get-workspace-impact/index.js'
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


const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'
const WORKSPACE_ID: PrefixedId<'wks'> = 'wks_00UTbSSHa02u9JdR1lZSjsKO'
const SESSION_ID: PrefixedId<'ses'> = 'ses_00UTbTz3Q02vbMIZo4Vbukdc'

function workspaceWith(input: {
  invitations?: {
    __INVITED_CONTACT__: string
    invitation_id: PrefixedId<'ivt'>
  }[]
  is_default?: boolean
  memberships?: {
    membership_id: PrefixedId<'mbr'>
    user: {
      name: string
    } | null
  }[]
  sessions?: {
    session_id: PrefixedId<'ses'>
  }[]
}) {
const { invitations = [], memberships = [], sessions = [] } = input
const isDefault = input.is_default ?? false

  return Object.assign(
    mockWorkspace({
      is_default: isDefault,
    }),
    {
      invitations,
      memberships,
      sessions,
    },
  )
}

function getWorkspaceImpact(workspace: unknown) {
  const workspaceRepository = fakeRepository<'iam_workspace'>({
    findFirst: workspace,
  })

  return {
    getWorkspaceImpact: new GetWorkspaceImpactUseCase(workspaceRepository),
    workspaceRepository,
  }
}

describe('GetWorkspaceImpactUseCase', () => {
  it('counts the memberships and pending invitations that go with the workspace, and samples them', async () => {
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
    const { getWorkspaceImpact: get } = getWorkspaceImpact(
      workspaceWith({
        invitations: [
          {
            __INVITED_CONTACT__: '__INVITED_VALUE__',
            invitation_id: 'ivt_invitation10000000000000',
          },
        ],
        memberships,
      }),
    )

    const impact = await get.execute({
      action: 'delete',
      organization_id: ORGANIZATION_ID,
      workspace_id: WORKSPACE_ID,
    }, SYSTEM)

    expect(impact).toMatchObject({
      action: 'delete',
      blocking: [],
      notice: null,
      reversible: false,
    })
    expect(impact.impacted).toEqual([
      {
        count: ACTION_IMPACT_SAMPLE_MAX + 2,
        kind: 'membership',
        sample: memberships.slice(0, ACTION_IMPACT_SAMPLE_MAX).map((held) => ({
          id: held.membership_id,
          label: held.user?.name ?? held.membership_id,
        })),
      },
      {
        count: 1,
        kind: 'invitation',
        sample: [
          {
            id: 'ivt_invitation10000000000000',
            label: '__INVITED_VALUE__',
          },
        ],
      },
    ])
    expect(impact.impacted[0]?.sample[0]).toEqual({
      id: 'mbr_000000000000000000000000',
      label: 'mbr_000000000000000000000000',
    })
  })

  it('blocks the default workspace, and leaves out what it would not touch', async () => {
    const { getWorkspaceImpact: get } = getWorkspaceImpact(
      workspaceWith({
        is_default: true,
      }),
    )

    const impact = await get.execute({
      action: 'delete',
      organization_id: ORGANIZATION_ID,
      workspace_id: WORKSPACE_ID,
    }, SYSTEM)

    expect(impact.blocking).toEqual([
      {
        code: iamExceptions.defaultWorkspace.code,
        count: 1,
      },
    ])
    expect(impact.impacted).toEqual([])
  })

  it('warns that the caller’s own session leaves the workspace when it sits there', async () => {
    const { getWorkspaceImpact: get } = getWorkspaceImpact(
      workspaceWith({
        sessions: [
          {
            session_id: SESSION_ID,
          },
        ],
      }),
    )

    const impact = await get.execute({
      action: 'delete',
      organization_id: ORGANIZATION_ID,
      session_id: SESSION_ID,
      workspace_id: WORKSPACE_ID,
    }, SYSTEM)

    expect(impact.notice).toBe('iam.leaves_current_workspace')
  })

  it('reads the workspace of the organization with its members, pending invitations and the caller’s session', async () => {
    const { getWorkspaceImpact: get, workspaceRepository } = getWorkspaceImpact(
      workspaceWith({}),
    )

    await get.execute({
      action: 'delete',
      organization_id: ORGANIZATION_ID,
      session_id: SESSION_ID,
      workspace_id: WORKSPACE_ID,
    }, SYSTEM)

    const [query] = vi.mocked(workspaceRepository.findFirst).mock.calls[0] ?? []

    expect(readQuery(query).where).toEqual({
      and: [
        {
          eq: [
            'workspace_id',
            WORKSPACE_ID,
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
    expect(readQuery(query?.with?.invitations).where).toEqual({
      eq: [
        'status',
        'pending',
      ],
    })
    expect(readQuery(query?.with?.sessions).where).toEqual({
      eq: [
        'session_id',
        SESSION_ID,
      ],
    })
  })

  it('reads no session at all for a caller without one', async () => {
    const { getWorkspaceImpact: get, workspaceRepository } = getWorkspaceImpact(
      workspaceWith({}),
    )

    await get.execute({
      action: 'delete',
      organization_id: ORGANIZATION_ID,
      workspace_id: WORKSPACE_ID,
    }, SYSTEM)

    const [query] = vi.mocked(workspaceRepository.findFirst).mock.calls[0] ?? []

    expect(readQuery(query?.with?.sessions).where).toEqual({
      never: true,
    })
  })

  it('answers not found for a workspace outside the organization', async () => {
    const { getWorkspaceImpact: get } = getWorkspaceImpact(undefined)

    await expect(
      get.execute({
        action: 'delete',
        organization_id: ORGANIZATION_ID,
        workspace_id: WORKSPACE_ID,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.workspaceNotFound)
  })
})

describe('GetWorkspaceImpactUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      GetWorkspaceImpactUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let getWorkspaceImpact: GetWorkspaceImpactUseCase

  async function shippedRole(key: string) {
    const role = await database.repository('iam_role').findFirst({ ...SYSTEM,
      where: (fields, { and, eq, isNull }) =>
        and(eq(fields.key, key), isNull(fields.organization_id)),
    })

    assert(role, `no shipped role ${key}`)

        return role.role_id
  }

  async function acme() {
    const organization = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: 'Acme',
      slug: 'acme',
      status: 'active',
      workspace_mode: 'multi',
    }, SYSTEM)
    const landing = await database.repository('iam_workspace').insert({
      is_default: true,
      name: 'Acme',
      organization_id: organization.organization_id,
      slug: 'default',
    }, SYSTEM)
    const operations = await database.repository('iam_workspace').insert({
      is_default: false,
      name: 'Operações',
      organization_id: organization.organization_id,
      slug: 'operacoes',
    }, SYSTEM)

    return {
      landing_id: landing.workspace_id,
      operations_id: operations.workspace_id,
      organization_id: organization.organization_id,
    }
  }

  async function invite(
    organizationId: PrefixedId<'org'>,
    workspaceId: PrefixedId<'wks'>,
    email: string,
    status: 'accepted' | 'pending',
  ) {
    return database.repository('iam_invitation').insert({
      accepted_at:
        status === 'accepted' ? new Date('2026-09-02T00:00:00.000Z') : null,
      ...mockInvitedContact(email),
      expires_at: new Date('2100-01-01T00:00:00.000Z'),
      organization_id: organizationId,
      role_id: await shippedRole('member'),
      status,
      token_hash: `token-${email}`,
      workspace_id: workspaceId,
    }, SYSTEM)
  }


  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    getWorkspaceImpact = database.get(GetWorkspaceImpactUseCase)
  })

  databaseTest('counts the members still there and the invitations still pending, and the caller’s own session in it', async () => {
    const acmeScene = await acme()
    const ana = await database.repository('iam_user').insert({
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana Ribeiro',
    }, SYSTEM)
    const bia = await database.repository('iam_user').insert({
      ...mockUserContacts('bia@acme.test'),
      name: 'Bia Souza',
    }, SYSTEM)
    const held = await database.repository('iam_membership').insert({
      organization_id: acmeScene.organization_id,
      role_id: await shippedRole('member'),
      status: 'active',
      user_id: ana.user_id,
      workspace_id: acmeScene.operations_id,
    }, SYSTEM)
    const left = await database.repository('iam_membership').insert({
      organization_id: acmeScene.organization_id,
      role_id: await shippedRole('member'),
      status: 'active',
      user_id: bia.user_id,
      workspace_id: acmeScene.operations_id,
    }, SYSTEM)
    await database.repository('iam_membership').softDeleteById(left.membership_id, SYSTEM)
    const pending = await invite(
      acmeScene.organization_id,
      acmeScene.operations_id,
      'caio@acme.test',
      'pending',
    )
    await invite(acmeScene.organization_id, acmeScene.operations_id, 'davi@acme.test', 'accepted')
    const session = await database.repository('iam_session').insert({
      client: 'console',
      expires_at: new Date('2100-01-01T00:00:00.000Z'),
      method: '__SESSION_METHOD__',
      organization_id: acmeScene.organization_id,
      refresh_token_hash: 'ana-hash',
      status: 'active',
      user_id: ana.user_id,
      workspace_id: acmeScene.operations_id,
    }, SYSTEM)

    const impact = await getWorkspaceImpact.execute({
      action: 'delete',
      organization_id: acmeScene.organization_id,
      session_id: session.session_id,
      workspace_id: acmeScene.operations_id,
    }, SYSTEM)
    const elsewhere = await getWorkspaceImpact.execute({
      action: 'delete',
      organization_id: acmeScene.organization_id,
      workspace_id: acmeScene.operations_id,
    }, SYSTEM)

    expect(impact).toEqual({
      action: 'delete',
      blocking: [],
      impacted: [
        {
          count: 1,
          kind: 'membership',
          sample: [
            {
              id: held.membership_id,
              label: 'Ana Ribeiro',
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
      ],
      notice: 'iam.leaves_current_workspace',
      reversible: false,
    })
    expect(elsewhere.notice).toBeNull()
  })

  databaseTest('blocks the default workspace, and answers not found for one of another organization', async () => {
    const acmeScene = await acme()
    const globex = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: 'Globex',
      slug: 'globex',
      status: 'active',
      workspace_mode: 'single',
    }, SYSTEM)

    const impact = await getWorkspaceImpact.execute({
      action: 'delete',
      organization_id: acmeScene.organization_id,
      workspace_id: acmeScene.landing_id,
    }, SYSTEM)

    expect(impact.blocking).toEqual([
      {
        code: iamExceptions.defaultWorkspace.code,
        count: 1,
      },
    ])
    await expect(
      getWorkspaceImpact.execute({
        action: 'delete',
        organization_id: globex.organization_id,
        workspace_id: acmeScene.landing_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.workspaceNotFound)
  })
})
