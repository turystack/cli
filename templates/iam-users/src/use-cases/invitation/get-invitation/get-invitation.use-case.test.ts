import { systemReader } from '@turystack/nestjs-context'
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
import { fakeRepository } from '@turystack/nestjs-database/testing'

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
}

function getInvitation(findByIdOrThrow: unknown) {
  const invitationRepository = fakeRepository<'iam_invitation'>({
    findByIdOrThrow,
  })

  return {
    getInvitation: new GetInvitationUseCase(invitationRepository, fixedClock(NOW)),
    invitationRepository,
  }
}

describe('GetInvitationUseCase', () => {
  it('reads the invitation with its role, as the backoffice shows it', async () => {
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
    const [id, , query] =
      vi.mocked(invitationRepository.findByIdOrThrow).mock.calls[0] ?? []

    expect(id).toBe(input.invitation_id)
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

  it('shows a pending invitation past its deadline as expired', async () => {
    const { getInvitation: get } = getInvitation(
      Object.assign(
        mockInvitation({
          expires_at: NOW,
        }),
        {
          role: null,
        },
      ),
    )

    await expect(get.execute(input, SYSTEM)).resolves.toMatchObject({
      role: {
        key: '',
        name: '',
      },
      status: 'expired',
    })
  })

  it('refuses an invitation nobody has', async () => {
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
    getInvitation = database.get(GetInvitationUseCase)
  })

  databaseTest('reads the offer with its role, and answers not found to who it is not for', async () => {
    const offered = await invited('ana@acme.test')

    const invitation = await getInvitation.execute({
      actor: input.actor,
      invitation_id: offered.invitation_id,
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
      }, {
        reader: {
          kind: 'person',
          user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
        },
      }),
    ).rejects.toThrow(iamExceptions.invitationNotFound)
  })
})
