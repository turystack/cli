import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { assert, describe, expect, it, vi } from 'vitest'
import { fixedClock } from '@turystack/nestjs-context/testing'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import { iamExceptions } from '@/support/iam.exceptions.js'
import {
  Invitation,
  InvitationClaimed,
  mockInvitation,
  mockInvitedContact,
} from '@/entities/invitation/index.js'
import { ClaimInvitationUseCase } from '@/use-cases/invitation/claim-invitation/index.js'
import { ContextModule } from '@turystack/nestjs-context'
import type { Repository } from '@turystack/nestjs-database'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { SeedIam } from '@/support/iam.seed.js'
import { iamTables } from '@/database.tables.js'
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import type { ClaimInvitationInput } from '@/use-cases/invitation/claim-invitation/claim-invitation.types.js'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const NOW = new Date('2026-09-07T09:41:00.000Z')

const input: ClaimInvitationInput = {
  invitation_id: 'ivt_00UTbTTDU02sfpk6uHV95NzM',
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

function claimInvitation(claimed: unknown[]) {
  const invitationRepository = fakeRepository<'iam_invitation'>({
    updateMany: claimed,
  })

  return {
    claimInvitation: new ClaimInvitationUseCase(invitationRepository, fixedClock(NOW), publisherService),
    invitationRepository,
  }
}

describe('ClaimInvitationUseCase', () => {
  it('marks only a still pending invitation accepted, by the person who took it', async () => {
    const accepted = mockInvitation({
      accepted_at: NOW,
      status: 'accepted',
      user_id: input.user_id,
    })
    const { claimInvitation: claim, invitationRepository } = claimInvitation([
      accepted,
    ])

    await expect(claim.execute(input, SYSTEM)).resolves.toBe(accepted)

    const [query] = vi.mocked(invitationRepository.updateMany).mock.calls[0] ?? []

    expect(query?.data).toEqual({
      accepted_at: NOW,
      status: 'accepted',
      user_id: input.user_id,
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
    expect(publisherService.publish).toHaveBeenCalledWith(
      InvitationClaimed,
      expect.objectContaining({
        invitation_id: 'ivt_00UTbTTDU02sfpk6uHV95NzM',
      }),
    )
  })

  it('refuses an invitation another acceptance already claimed', async () => {
    const { claimInvitation: claim } = claimInvitation([])

    await expect(claim.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.invitationNotAcceptable,
    )
  })
})

describe('ClaimInvitationUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ClaimInvitationUseCase,
      GetShippedRoleUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let claimInvitation: ClaimInvitationUseCase
  let invitationRepository: Repository<'iam_invitation'>
  let invitationId: PrefixedId<'ivt'>
  let userIds: PrefixedId<'usr'>[]


  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    claimInvitation = database.get(ClaimInvitationUseCase)
    invitationRepository = database.repository('iam_invitation')

    const organization = await database.repository('iam_organization')
      .insert({
        kind: 'customer',
        name: 'Acme Viagens',
        slug: 'acme-viagens',
      }, SYSTEM)
    const member = await database.get(GetShippedRoleUseCase).execute({
      key: 'member',
    }, SYSTEM)
    const userRepository = database.repository('iam_user')
    const invitation = await invitationRepository.insert({
      ...mockInvitedContact('bia@acme.test'),
      expires_at: new Date('2100-01-01T00:00:00.000Z'),
      organization_id: organization.organization_id,
      role_id: member.role_id,
      status: 'pending',
      token_hash: Invitation.hashToken('the-token'),
      user_id: null,
// turystack:if workspaces
      workspace_id: null,
// turystack:end
    }, SYSTEM)

    invitationId = invitation.invitation_id
    userIds = []

    for (const name of [
      'bia',
      'caio',
    ]) {
      const user = await userRepository.insert({
        ...mockUserContacts(`${name}@acme.test`),
        locale: 'en',
        name,
        time_zone: 'UTC',
      }, SYSTEM)

      userIds.push(user.user_id)
    }
  })

  databaseTest('claims a pending invitation for the person, once', async () => {
    const [bia] = userIds

    assert(bia, 'no user registered')

    await expect(
      claimInvitation.execute({
        invitation_id: invitationId,
        user_id: bia,
      }, SYSTEM),
    ).resolves.toMatchObject({
      status: 'accepted',
      user_id: bia,
    })
    await expect(
      claimInvitation.execute({
        invitation_id: invitationId,
        user_id: bia,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.invitationNotAcceptable)
  })

  databaseTest(
    'lets only one of two racing acceptances claim the invitation',
    {
      meta: {
        committed: true,
      },
    },
    async () => {
    const outcomes = await Promise.allSettled(
      userIds.map((userId) =>
        claimInvitation.execute({
          invitation_id: invitationId,
          user_id: userId,
        }, SYSTEM),
      ),
    )
    const claimed = outcomes.filter((outcome) => outcome.status === 'fulfilled')
    const refused = outcomes.flatMap((outcome) =>
      outcome.status === 'rejected'
        ? [
            outcome.reason,
          ]
        : [],
    )
    const stored = await invitationRepository.findById(invitationId, SYSTEM)

    expect(claimed).toHaveLength(1)
    expect(refused).toEqual([
      expect.any(iamExceptions.invitationNotAcceptable),
    ])
    expect(stored).toMatchObject({
      status: 'accepted',
    })
    expect(userIds).toContain(stored?.user_id)
  })
})
