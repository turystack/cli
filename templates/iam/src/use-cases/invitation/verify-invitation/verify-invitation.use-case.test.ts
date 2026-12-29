// turystack:file-if invite_link
import { ClockService, ContextModule, systemReader } from '@turystack/nestjs-context'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { databaseRelations, databaseSchema } from '__SCOPE__/database'

import { iamTables } from '@/database.tables.js'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { SeedIam } from '@/support/iam.seed.js'

import {
  Invitation,
  InvitationVerified,
  mockInvitation,
  mockInvitedContact,
} from '@/entities/invitation/index.js'
import { VerifyInvitationUseCase } from '@/use-cases/invitation/verify-invitation/index.js'

const SYSTEM = {
  reader: systemReader(),
}

const publish = vi.fn()

function verifyInvitation(updated: Invitation[]) {
  const invitationRepository = fakeRepository<'iam_invitation'>({
    updateMany: updated,
  })

  return {
    invitationRepository,
    verifyInvitation: new VerifyInvitationUseCase(
      invitationRepository,
      {
        publish,
      } as unknown as PublisherService,
    ),
  }
}

const input = {
  contact: '__INVITED_VALUE__',
  invitation_id: mockInvitation().invitation_id,
  token: 'the-token',
}

beforeEach(() => {
  publish.mockClear()
})

describe('VerifyInvitationUseCase', () => {
  it('hands a link that proves the contact, storing only the hash of the proof', async () => {
    const invitation = mockInvitation()
    const verify = verifyInvitation([
      invitation,
    ])
    const proved = await verify.verifyInvitation.execute(input, SYSTEM)
    const [secret, proof] = proved.invitation_token.split('.')
    const [update] =
      vi.mocked(verify.invitationRepository.updateMany).mock.calls[0] ?? []

    expect(secret).toBe('the-token')
    expect(update?.data).toEqual({
      __INVITED_CONTACT___proof_hash: Invitation.hashToken(String(proof)),
    })
    expect(publish).toHaveBeenCalledWith(
      InvitationVerified,
      expect.objectContaining({
        invitation_id: invitation.invitation_id,
      }),
    )
  })

// turystack:if invite_to_email && invite_to_phone
  it('proves the number, when the code reached it', async () => {
    const verify = verifyInvitation([
      mockInvitation(),
    ])

    await verify.verifyInvitation.execute({
      ...input,
      contact: '+5511998877660',
    }, SYSTEM)

    const [update] =
      vi.mocked(verify.invitationRepository.updateMany).mock.calls[0] ?? []

    expect(update?.data).toEqual({
      phone_proof_hash: expect.any(String),
    })
  })

// turystack:end
  it('touches only the pending offer that still has this link', async () => {
    const verify = verifyInvitation([
      mockInvitation(),
    ])

    await verify.verifyInvitation.execute(input, SYSTEM)

    const [update] =
      vi.mocked(verify.invitationRepository.updateMany).mock.calls[0] ?? []

    expect(readQuery(update).where).toEqual({
      and: [
        {
          eq: [
            'invitation_id',
            input.invitation_id,
          ],
        },
        {
          eq: [
            'token_hash',
            Invitation.hashToken('the-token'),
          ],
        },
        {
          eq: [
            'status',
            'pending',
          ],
        },
      ],
    })
  })

  it('refuses an offer closed or renewed meanwhile, and says nothing happened', async () => {
    const verify = verifyInvitation([])

    await expect(
      verify.verifyInvitation.execute(input, SYSTEM),
    ).rejects.toThrow(iamExceptions.invitationNotAcceptable)
    expect(publish).not.toHaveBeenCalled()
  })
})

describe('VerifyInvitationUseCase, on the database', () => {
  const DAY = 86_400_000

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      VerifyInvitationUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase

  async function invited(status: 'pending' | 'revoked') {
// turystack:if company
    const organization = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: 'Acme Viagens',
      slug: 'acme-viagens',
    }, SYSTEM)
    const role = await database.repository('iam_role').findFirstOrThrow(
      { ...SYSTEM,
        where: (fields, { and, eq, isNull }) =>
          and(eq(fields.key, 'member'), isNull(fields.organization_id)),
      },
      () => new Error('no shipped role member'),
    )
// turystack:else
    const role = await database.repository('iam_role').findFirstOrThrow(
      { ...SYSTEM,
        where: (fields, { eq }) =>
          eq(fields.key, 'operator'),
      },
      () => new Error('no shipped role operator'),
    )
// turystack:end

    return database.repository('iam_invitation').insert({
      ...mockInvitedContact('bia@acme.test'),
      expires_at: new Date(database.get(ClockService).now().getTime() + DAY),
// turystack:if company
      organization_id: organization.organization_id,
// turystack:end
      role_id: role.role_id,
      status,
      token_hash: Invitation.hashToken('the-token'),
      user_id: null,
// turystack:if workspaces
      workspace_id: null,
// turystack:end
    }, SYSTEM)
  }

  function stored(invitationId: Invitation['invitation_id']) {
    return database
      .repository('iam_invitation')
      .findByIdOrThrow(invitationId, () => new Error('gone'), SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
  })

  databaseTest('keeps the proof the link carries from now on, and the link itself', async () => {
    const offered = await invited('pending')
    const proved = await database.get(VerifyInvitationUseCase).execute({
      ...input,
      invitation_id: offered.invitation_id,
    }, SYSTEM)
    const invitation = await stored(offered.invitation_id)

    expect(invitation.contactProvedBy('the-token')).toBeNull()
    expect(invitation.contactProvedBy(proved.invitation_token)).toBe(
      invitation.__INVITED_CONTACT__,
    )
    expect(invitation.token_hash).toBe(offered.token_hash)
  })

  databaseTest('proves nothing on an offer withdrawn meanwhile', async () => {
    const offered = await invited('revoked')

    await expect(
      database.get(VerifyInvitationUseCase).execute({
        ...input,
        invitation_id: offered.invitation_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.invitationNotAcceptable)
    expect(
      (await stored(offered.invitation_id)).__INVITED_CONTACT___proof_hash,
    ).toBe(offered.__INVITED_CONTACT___proof_hash)
  })
})
