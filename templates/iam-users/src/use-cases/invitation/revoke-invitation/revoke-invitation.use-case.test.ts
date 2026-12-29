import { systemReader } from '@turystack/nestjs-context'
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
  INVITATION_RELATIONS,
  InvitationRevoked,
  mockInvitation,
  mockInvitedContact,
} from '@/entities/invitation/index.js'
import { RevokeInvitationUseCase } from '@/use-cases/invitation/revoke-invitation/index.js'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import type { RevokeInvitationInput } from '@/use-cases/invitation/revoke-invitation/revoke-invitation.types.js'

const SYSTEM = {
  reader: systemReader(),
}

const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const NOW = new Date('2026-09-07T09:41:00.000Z')

const input: RevokeInvitationInput = {
  invitation_id: 'ivt_00UTbTTDU02sfpk6uHV95NzM',
}

function withRelations(invitation: Invitation) {
  return Object.assign(invitation, {
    role: {
      key: 'operator',
      name: 'Operator',
    },
  })
}

function revokeInvitation(found: unknown, revoked: unknown[]) {
  const invitationRepository = fakeRepository<'iam_invitation'>({
    findByIdOrThrow: found,
    updateMany: revoked,
  })

  return {
    invitationRepository,
    revokeInvitation: new RevokeInvitationUseCase(
      invitationRepository,
      fixedClock(NOW),
      publisherService,
    ),
  }
}

describe('RevokeInvitationUseCase', () => {
  it('withdraws a pending invitation, only while it is still pending', async () => {
    const { invitationRepository, revokeInvitation: revoke } = revokeInvitation(
      withRelations(mockInvitation()),
      [
        mockInvitation({
          revoked_at: NOW,
          status: 'revoked',
        }),
      ],
    )

    const described = await revoke.execute(input, SYSTEM)

    const [foundId, , found] =
      vi.mocked(invitationRepository.findByIdOrThrow).mock.calls[0] ?? []
    const [query] =
      vi.mocked(invitationRepository.updateMany).mock.calls[0] ?? []

    expect(foundId).toBe(input.invitation_id)
    expect(found?.with).toBe(INVITATION_RELATIONS)
    expect(query?.data).toEqual({
      revoked_at: NOW,
      status: 'revoked',
    })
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
            'status',
            'pending',
          ],
        },
      ],
    })
    expect(described).toMatchObject({
      can: {
        resend: {
          allowed: false,
          reason: 'iam.invitation_closed',
        },
        revoke: {
          allowed: false,
        },
      },
      role: {
        key: 'operator',
      },
      status: 'revoked',
    })
    expect(publisherService.publish).toHaveBeenCalledWith(
      InvitationRevoked,
      expect.objectContaining({
        invitation_id: 'ivt_00UTbTTDU02sfpk6uHV95NzM',
      }),
    )
  })

  it('refuses an invitation another request closed between the read and the write', async () => {
    const { revokeInvitation: revoke } = revokeInvitation(
      withRelations(mockInvitation()),
      [],
    )

    await expect(revoke.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.invitationClosed,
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
  ])(
    'refuses an invitation already %s, and writes nothing',
    async (_state, invitation) => {
      const { invitationRepository, revokeInvitation: revoke } =
        revokeInvitation(withRelations(invitation), [])

      await expect(revoke.execute(input, SYSTEM)).rejects.toThrow(
        iamExceptions.invitationClosed,
      )
      expect(invitationRepository.updateMany).not.toHaveBeenCalled()
    },
  )

  it('refuses an invitation that does not exist', async () => {
    const { revokeInvitation: revoke } = revokeInvitation(
      vi.fn(async (_query: unknown, refusal: () => Error) => {
        throw refusal()
      }),
      [],
    )

    await expect(revoke.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.invitationNotFound,
    )
  })
})

describe('RevokeInvitationUseCase, on the database', () => {
  const DAY = 86_400_000

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      RevokeInvitationUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let revokeInvitation: RevokeInvitationUseCase

  function now() {
    return database.get(ClockService).now().getTime()
  }

  async function shippedRole(key: string) {
    const role = await database.repository('iam_role').findFirstOrThrow(
      { ...SYSTEM,
        where: (fields, { eq }) =>
          eq(fields.key, key),
      },
      () => new Error(`no shipped role ${key}`),
    )

    return role.role_id
  }

  async function invited(
    email: string,
    offer: {
      expires_at?: Date
      status?: 'accepted' | 'expired' | 'pending' | 'revoked'
    } = {},
  ) {
    return database.repository('iam_invitation').insert({
      ...mockInvitedContact(email),
      expires_at: offer.expires_at ?? new Date(now() + DAY),
      role_id: await shippedRole('operator'),
      status: offer.status ?? 'pending',
      token_hash: Invitation.hashToken(email),
      user_id: null,
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    revokeInvitation = database.get(RevokeInvitationUseCase)
  })

  databaseTest('revokes the pending offer, and refuses it once closed', async () => {
    const offered = await invited('ana@acme.test')

    await revokeInvitation.execute({
      invitation_id: offered.invitation_id,
    }, SYSTEM)

    expect(
      await database
        .repository('iam_invitation')
        .findByIdOrThrow(offered.invitation_id, () => new Error('gone'), SYSTEM),
    ).toMatchObject({
      revoked_at: expect.any(Date),
      status: 'revoked',
    })
    await expect(
      revokeInvitation.execute({
        invitation_id: offered.invitation_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.invitationClosed)
  })

  databaseTest('answers not found for who the offer is not for, and leaves it pending', async () => {
    const offered = await invited('ana@acme.test')

    await expect(
      revokeInvitation.execute({
        invitation_id: offered.invitation_id,
      }, {
        reader: {
          kind: 'person',
          user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
        },
      }),
    ).rejects.toThrow(iamExceptions.invitationNotFound)
    expect(
      (
        await database
          .repository('iam_invitation')
          .findByIdOrThrow(offered.invitation_id, () => new Error('gone'), SYSTEM)
      ).status,
    ).toBe('pending')
  })
})
