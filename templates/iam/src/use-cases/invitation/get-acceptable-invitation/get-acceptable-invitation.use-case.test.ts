import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { SeedIam } from '@/support/iam.seed.js'
import { ClockService } from '@turystack/nestjs-context'

import { fixedClock } from '@turystack/nestjs-context/testing'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  Invitation,
  mockInvitation,
  mockInvitedContact,
} from '@/entities/invitation/index.js'
import { GetAcceptableInvitationUseCase } from '@/use-cases/invitation/get-acceptable-invitation/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const NOW = new Date('2026-09-07T09:41:00.000Z')

function findAcceptableInvitation(findFirstOrThrow: unknown) {
  const invitationRepository = fakeRepository<'iam_invitation'>({
    findFirstOrThrow,
  })

  return {
    findAcceptableInvitation: new GetAcceptableInvitationUseCase(
      invitationRepository,
      fixedClock(NOW),
    ),
    invitationRepository,
  }
}

describe('GetAcceptableInvitationUseCase', () => {
  it('finds the invitation by the hash of the link token, with the names the offer shows', async () => {
    const invitation = mockInvitation()
    const { findAcceptableInvitation: find, invitationRepository } =
      findAcceptableInvitation(invitation)

    await expect(find.execute({ token: 'the-token' }, SYSTEM)).resolves.toBe(invitation)

    const [query] =
      vi.mocked(invitationRepository.findFirstOrThrow).mock.calls[0] ?? []

    expect(readQuery(query).where).toEqual({
      eq: [
        'token_hash',
        Invitation.hashToken('the-token'),
      ],
    })
    expect(query?.with).toEqual({
      organization: {
        columns: {
          kind: true,
          name: true,
        },
      },
// turystack:if workspaces
      role: {
        columns: {
          key: true,
          name: true,
        },
      },
      workspace: {
        columns: {
          name: true,
        },
      },
// turystack:else
      role: {
        columns: {
          key: true,
          name: true,
        },
      },
// turystack:end
    })
  })

  it('holds the row when the acceptance asks for it', async () => {
    const { findAcceptableInvitation: find, invitationRepository } =
      findAcceptableInvitation(mockInvitation())

    await find.execute({ token: 'the-token' }, {
      ...SYSTEM,
      lock: 'update',
    })

    expect(invitationRepository.findFirstOrThrow).toHaveBeenCalledWith(
      expect.objectContaining({
        lock: 'update',
      }),
      expect.any(Function),
    )
  })

  it('refuses a token that matches no invitation', async () => {
    const { findAcceptableInvitation: find } = findAcceptableInvitation(
      vi.fn(async (_query: unknown, refusal: () => Error) => {
        throw refusal()
      }),
    )

    await expect(find.execute({ token: 'unknown' }, SYSTEM)).rejects.toThrow(
      iamExceptions.invitationNotAcceptable,
    )
  })

  it.each([
    [
      'lapsed',
      mockInvitation({
        expires_at: NOW,
      }),
    ],
    [
      'accepted',
      mockInvitation({
        status: 'accepted',
      }),
    ],
    [
      'revoked',
      mockInvitation({
        status: 'revoked',
      }),
    ],
  ])('refuses an invitation already %s', async (_state, invitation) => {
    const { findAcceptableInvitation: find } =
      findAcceptableInvitation(invitation)

    await expect(find.execute({ token: 'the-token' }, SYSTEM)).rejects.toThrow(
      iamExceptions.invitationNotAcceptable,
    )
  })
})

describe('GetAcceptableInvitationUseCase, on the database', () => {
  const DAY = 86_400_000

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      GetAcceptableInvitationUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let getAcceptableInvitation: GetAcceptableInvitationUseCase

  function now() {
    return database.get(ClockService).now().getTime()
  }

  async function organization(slug: string) {
    return database.repository('iam_organization').insert({
      kind: 'customer',
      name: `Acme ${slug}`,
      slug,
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
    getAcceptableInvitation = database.get(GetAcceptableInvitationUseCase)
  })

  databaseTest('finds the pending offer by its token’s hash, with the organization and role it names', async () => {
    const acme = await organization('acme')
    const offered = await invited(acme.organization_id, 'ana@acme.test')

    const invitation = await getAcceptableInvitation.execute({
      token: `${acme.organization_id}:ana@acme.test`,
    }, SYSTEM)

    expect(invitation.invitation_id).toBe(offered.invitation_id)
    expect(invitation.organization).toEqual({
      kind: 'customer',
      name: acme.name,
    })
    expect(invitation.role).toMatchObject({
      key: 'member',
    })
  })

  databaseTest('refuses a token no offer carries, and an offer past its deadline', async () => {
    const acme = await organization('acme')

    await invited(acme.organization_id, 'ana@acme.test', {
      expires_at: new Date(now() - DAY),
    })

    await expect(
      getAcceptableInvitation.execute({
        token: 'no-offer-carries-this',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.invitationNotAcceptable)
    await expect(
      getAcceptableInvitation.execute({
        token: `${acme.organization_id}:ana@acme.test`,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.invitationNotAcceptable)
  })
})
