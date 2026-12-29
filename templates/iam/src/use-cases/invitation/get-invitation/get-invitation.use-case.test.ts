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

import { fixedClock } from '@turystack/nestjs-context/testing'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { INVITATION_RELATIONS, mockInvitation } from '@/entities/invitation/index.js'
import { GetInvitationUseCase } from '@/use-cases/invitation/get-invitation/index.js'
import type { GetInvitationInput } from '@/use-cases/invitation/get-invitation/get-invitation.types.js'

const SYSTEM = {
  reader: systemReader(),
}


const NOW = new Date('2026-09-07T09:41:00.000Z')

const input: GetInvitationInput = {
  actor: {
    permissions: [],
    user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
  },
  invitation_id: 'ivt_00UTbTTDU02sfpk6uHV95NzM',
  organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
}

function getInvitation(findFirstOrThrow: unknown) {
  const invitationRepository = fakeRepository<'iam_invitation'>({
    findFirstOrThrow,
  })

  return {
    getInvitation: new GetInvitationUseCase(invitationRepository, fixedClock(NOW)),
    invitationRepository,
  }
}

describe('GetInvitationUseCase', () => {
// turystack:if workspaces
  it('reads the invitation of the organization with its role and workspace, as the console shows it', async () => {
    const invitation = Object.assign(
      mockInvitation({
        workspace_id: 'wks_00UTbSSHa02u9JdR1lZSjsKO',
      }),
      {
        role: {
          key: 'admin',
          name: 'Admin',
          role_permissions: [],
        },
        workspace: {
          name: 'Operações',
          workspace_id: 'wks_00UTbSSHa02u9JdR1lZSjsKO',
        },
      },
    )
    const { getInvitation: get, invitationRepository } = getInvitation(invitation)

    const described = await get.execute(input, SYSTEM)
    const [query] =
      vi.mocked(invitationRepository.findFirstOrThrow).mock.calls[0] ?? []

    expect(readQuery(query).where).toEqual({
      and: [
        {
          eq: [
            'invitation_id',
            input.invitation_id,
          ],
        },
        {
          eq: [
            'organization_id',
            input.organization_id,
          ],
        },
      ],
    })
    expect(query?.with).toBe(INVITATION_RELATIONS)
    expect(described).toMatchObject({
      can: {
        resend: {
          allowed: true,
        },
        revoke: {
          allowed: true,
        },
      },
      __INVITED_CONTACT__: '__INVITED_VALUE__',
      invitation_id: input.invitation_id,
      role: {
        key: 'admin',
        name: 'Admin',
        role_id: invitation.role_id,
      },
      status: 'pending',
      workspace: {
        name: 'Operações',
        workspace_id: 'wks_00UTbSSHa02u9JdR1lZSjsKO',
      },
    })
  })
// turystack:else
  it('reads the invitation of the organization with its role, as the console shows it', async () => {
    const invitation = Object.assign(
      mockInvitation(),
      {
        role: {
          key: 'admin',
          name: 'Admin',
          role_permissions: [],
        },
      },
    )
    const { getInvitation: get, invitationRepository } = getInvitation(invitation)

    const described = await get.execute(input, SYSTEM)
    const [query] =
      vi.mocked(invitationRepository.findFirstOrThrow).mock.calls[0] ?? []

    expect(readQuery(query).where).toEqual({
      and: [
        {
          eq: [
            'invitation_id',
            input.invitation_id,
          ],
        },
        {
          eq: [
            'organization_id',
            input.organization_id,
          ],
        },
      ],
    })
    expect(query?.with).toBe(INVITATION_RELATIONS)
    expect(described).toMatchObject({
      can: {
        resend: {
          allowed: true,
        },
        revoke: {
          allowed: true,
        },
      },
      __INVITED_CONTACT__: '__INVITED_VALUE__',
      invitation_id: input.invitation_id,
      role: {
        key: 'admin',
        name: 'Admin',
        role_id: invitation.role_id,
      },
      status: 'pending',
    })
  })
// turystack:end

  it('shows a pending invitation past its deadline as expired', async () => {
    const { getInvitation: get } = getInvitation(
      Object.assign(
        mockInvitation({
          expires_at: NOW,
        }),
        {
          role: null,
// turystack:if workspaces
          workspace: null,
// turystack:end
        },
      ),
    )

    await expect(get.execute(input, SYSTEM)).resolves.toMatchObject({
      role: {
        key: '',
        name: '',
      },
      status: 'expired',
// turystack:if workspaces
      workspace: null,
// turystack:end
    })
  })

  it('refuses an invitation the organization does not have', async () => {
    const { getInvitation: get } = getInvitation(
      vi.fn(async (_query: unknown, refusal: () => Error) => {
        throw refusal()
      }),
    )

    await expect(get.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.invitationNotFound,
    )
  })
})

describe('GetInvitationUseCase, on the database', () => {
  const DAY = 86_400_000

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      GetInvitationUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let getInvitation: GetInvitationUseCase

  async function organization(slug: string) {
    return database.repository('iam_organization').insert({
      kind: 'customer',
      name: `Acme ${slug}`,
      slug,
    }, SYSTEM)
  }

  function now() {
    return database.get(ClockService).now().getTime()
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

  async function invited(
    organizationId: PrefixedId<'org'>,
    email: string,
    offer: {
      expires_at?: Date
      status?: 'accepted' | 'expired' | 'pending' | 'revoked'
// turystack:if workspaces
      workspace_id?: PrefixedId<'wks'> | null
// turystack:end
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
// turystack:if workspaces
      workspace_id: offer.workspace_id ?? null,
// turystack:end
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    getInvitation = database.get(GetInvitationUseCase)
  })

  databaseTest('reads the organization’s offer with its role, and answers not found from another organization', async () => {
    const acme = await organization('acme')
    const globex = await organization('globex')
    const offered = await invited(acme.organization_id, 'ana@acme.test')

    const invitation = await getInvitation.execute({
      actor: input.actor,
      invitation_id: offered.invitation_id,
      organization_id: acme.organization_id,
    }, SYSTEM)

    expect(invitation).toMatchObject({
      ...mockInvitedContact('ana@acme.test'),
      invitation_id: offered.invitation_id,
      status: 'pending',
    })
    await expect(
      getInvitation.execute({
      actor: input.actor,
        invitation_id: offered.invitation_id,
        organization_id: globex.organization_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.invitationNotFound)
  })
})
