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

import { ConfigService } from '@turystack/nestjs-config'
import { fixedClock } from '@turystack/nestjs-context/testing'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
// turystack:if invite_email || invite_whatsapp
import { NotificationService } from '@turystack/nestjs-notifications'
// turystack:end
// turystack:if invite_email || invite_whatsapp
import { eventIdentifier } from '@turystack/nestjs-events'
// turystack:end

import { iamExceptions } from '@/support/iam.exceptions.js'

// turystack:if invite_email || invite_whatsapp
import { invitationTopic } from '@/notifications/invitation.topic.js'
// turystack:end
import {
  Invitation,
  INVITATION_RELATIONS,
  InvitationRenewed,
  mockInvitation,
  mockInvitedContact,
} from '@/entities/invitation/index.js'
import { PERMISSIONS } from '@/entities/permission/index.js'
import { RenewInvitationUseCase } from '@/use-cases/invitation/renew-invitation/index.js'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import type { RenewInvitationInput } from '@/use-cases/invitation/renew-invitation/renew-invitation.types.js'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const NOW = new Date('2026-09-07T09:41:00.000Z')

const authority: Pick<RenewInvitationInput, 'actor'> = {
  actor: {
    permissions: [
      'console:member.read',
    ],
    user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
  },
}

const input: RenewInvitationInput = {
  ...authority,
  invitation_id: 'ivt_00UTbTTDU02sfpk6uHV95NzM',
// turystack:if invite_email || invite_whatsapp
  locale: 'pt-br',
// turystack:end
  organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
} as const

function withRelations(
  invitation: Invitation,
  organization: {
    name: string
  } | null = {
    name: 'Acme Viagens',
  },
) {
  return Object.assign(invitation, {
    organization,
    role: {
      key: 'member',
      name: 'Member',
      role_permissions: [
        {
          permission: {
            key: 'console:member.read',
          },
        },
      ],
    },
// turystack:if workspaces
    workspace: null,
// turystack:end
  })
}

function renewInvitation(
  found: unknown,
  newer = false,
  renewed = [
    mockInvitation({
      expires_at: new Date('2026-09-14T09:41:00.000Z'),
    }),
  ],
) {
  const invitationRepository = fakeRepository<'iam_invitation'>({
    exists: newer,
    findFirstOrThrow: found,
    updateMany: renewed,
  })
  const notificationService = {
    send: vi.fn().mockResolvedValue(undefined),
  }

  return {
    notificationService,
    invitationRepository,
    renewInvitation: new RenewInvitationUseCase(
      invitationRepository,
      fixedClock(NOW),
// turystack:if invite_email || invite_whatsapp
      notificationService as unknown as NotificationService,
// turystack:end
      new ConfigService({
        AUTH_APP_URL: 'http://auth.acme.test/',
      }),
      publisherService,
    ),
  }
}

describe('RenewInvitationUseCase', () => {
  it('gives a pending invitation a new token and deadline and mails the new link', async () => {
    const {
// turystack:if invite_email || invite_whatsapp
      notificationService,
// turystack:end
      invitationRepository,
      renewInvitation: renew,
    } = renewInvitation(withRelations(mockInvitation()))

    const described = await renew.execute(input, SYSTEM)

    const [query] =
      vi.mocked(invitationRepository.findFirstOrThrow).mock.calls[0] ?? []
    const [write] =
      vi.mocked(invitationRepository.updateMany).mock.calls[0] ?? []
// turystack:if invite_email || invite_whatsapp
    const [topic, sent] =
      vi.mocked(notificationService.send).mock.calls[0] ?? []
    const token = String(sent?.payload.token)
// turystack:else
    const token = String(
      new URL(described.link).searchParams.get('token'),
    )
// turystack:end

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
    expect(query?.with).toEqual({
      ...INVITATION_RELATIONS,
      organization: {
        columns: {
          name: true,
        },
      },
    })
    expect(readQuery(write).where).toEqual({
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
    expect(write?.data).toEqual({
// turystack:if invite_proof && invite_to_email && !invite_email
      email_proof_hash: null,
// turystack:end
// turystack:if invite_proof && invite_to_phone && !invite_whatsapp
      phone_proof_hash: null,
// turystack:end
// turystack:if invite_proof && invite_email
      email_proof_hash: Invitation.hashToken(String(token.split('.')[1])),
// turystack:end
      expires_at: new Date('2026-09-14T09:41:00.000Z'),
// turystack:if invite_proof && invite_whatsapp && invite_email
      phone_proof_hash: expect.any(String),
// turystack:end
// turystack:if invite_proof && invite_whatsapp && !invite_email
      phone_proof_hash: Invitation.hashToken(String(token.split('.')[1])),
// turystack:end
      status: 'pending',
      token_hash: Invitation.hashToken(token),
    })
// turystack:if invite_email || invite_whatsapp
    expect(topic).toBe(invitationTopic)
    expect(sent).toEqual({
// turystack:if invite_whatsapp && !invite_email
      identifier: 'ivt_00UTbTTDU02sfpk6uHV95NzM#2026-09-01T14:20:02.000Z#whatsapp',
// turystack:else
      identifier:
        'ivt_00UTbTTDU02sfpk6uHV95NzM#2026-09-01T14:20:02.000Z',
// turystack:end
      payload: {
        link: `http://auth.acme.test/invitation?token=${token}`,
        organization_name: 'Acme Viagens',
        token,
      },
      recipient_contacts: [
        {
// turystack:if invite_email || !invite_whatsapp
          email: '__INVITED_VALUE__',
// turystack:end
          locale: 'pt-br',
// turystack:if invite_whatsapp && !invite_email
          phone: '__INVITED_VALUE__',
// turystack:end
        },
      ],
    })
// turystack:end
    expect(described).toMatchObject({
      expires_at: new Date('2026-09-14T09:41:00.000Z'),
      role: {
        key: 'member',
      },
      status: 'pending',
    })
    expect(publisherService.publish).toHaveBeenCalledWith(
      InvitationRenewed,
      expect.objectContaining({
        identifier: 'ivt_00UTbTTDU02sfpk6uHV95NzM#2026-09-01T14:20:02.000Z',
      }),
    )
  })

  it('reopens a lapsed invitation when no newer one waits for the address', async () => {
    const { invitationRepository, renewInvitation: renew } = renewInvitation(
      withRelations(
        mockInvitation({
          status: 'expired',
        }),
        null,
      ),
    )

    await renew.execute(input, SYSTEM)

    const [query] = vi.mocked(invitationRepository.exists).mock.calls[0] ?? []

    expect(readQuery(query).where).toEqual({
      and: [
        {
          eq: [
            'organization_id',
            'org_00UTbS6uO030GzsnP45TGzmy',
          ],
        },
// turystack:if invite_to_email && invite_to_phone
        {
          or: [
            {
              inArray: [
                'email',
                [
                  '__INVITED_VALUE__',
                ],
              ],
            },
            {
              inArray: [
                'phone',
                [],
              ],
            },
          ],
        },
// turystack:else
        {
          eq: [
            '__INVITED_CONTACT__',
            '__INVITED_VALUE__',
          ],
        },
// turystack:end
        {
          eq: [
            'status',
            'pending',
          ],
        },
        {
          ne: [
            'invitation_id',
            input.invitation_id,
          ],
        },
      ],
    })
    expect(invitationRepository.updateMany).toHaveBeenCalledOnce()
  })

// turystack:if invite_email || invite_whatsapp
  it('mails an empty organization name when the organization was not read', async () => {
    const { notificationService, renewInvitation: renew } = renewInvitation(
      withRelations(mockInvitation(), null),
    )

    await renew.execute(input, SYSTEM)

    expect(vi.mocked(notificationService.send).mock.calls[0]?.[1]).toMatchObject({
      payload: {
        organization_name: '',
      },
    })
  })

// turystack:end
  it('refuses a lapsed invitation while a newer one waits for the address, and sends nothing', async () => {
    const {
      notificationService,
      invitationRepository,
      renewInvitation: renew,
    } = renewInvitation(
      withRelations(
        mockInvitation({
          status: 'expired',
        }),
      ),
      true,
    )

    await expect(renew.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.invitationPending,
    )
    expect(invitationRepository.updateMany).not.toHaveBeenCalled()
    expect(notificationService.send).not.toHaveBeenCalled()
  })

  it.each([
    'accepted',
    'revoked',
  ] as const)('refuses an invitation already %s', async (status) => {
    const {
      notificationService,
      invitationRepository,
      renewInvitation: renew,
    } = renewInvitation(
      withRelations(
        mockInvitation({
          status,
        }),
      ),
    )

    await expect(renew.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.invitationClosed,
    )
    expect(invitationRepository.updateMany).not.toHaveBeenCalled()
    expect(notificationService.send).not.toHaveBeenCalled()
  })

  it('refuses an invitation accepted while it was being renewed, and sends nothing', async () => {
    const { notificationService, renewInvitation: renew } = renewInvitation(
      withRelations(mockInvitation()),
      false,
      [],
    )

    await expect(renew.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.invitationClosed,
    )
    expect(notificationService.send).not.toHaveBeenCalled()
  })

  it('refuses a role granting a key the person resending lacks', async () => {
    const { invitationRepository, renewInvitation: renew } = renewInvitation(
      withRelations(mockInvitation()),
    )

    await expect(
      renew.execute({
        ...input,
        actor: {
          ...input.actor,
          permissions: [],
        },
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleAboveYours)
    expect(invitationRepository.updateMany).not.toHaveBeenCalled()
  })

  it('refuses an invitation that does not exist', async () => {
    const { renewInvitation: renew } = renewInvitation(
      vi.fn(async (_query: unknown, refusal: () => Error) => {
        throw refusal()
      }),
    )

    await expect(renew.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.invitationNotFound,
    )
  })
})

describe('RenewInvitationUseCase, on the database', () => {
  const DAY = 86_400_000

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      RenewInvitationUseCase,
      SeedIam,
// turystack:if invite_email || invite_whatsapp
      {
        provide: NotificationService,
        useValue: {
          send: vi.fn().mockResolvedValue(undefined),
        },
      },
// turystack:end
      {
        provide: ConfigService,
        useValue: new ConfigService({
          AUTH_APP_URL: 'http://auth.acme.test',
        }),
      },
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let renewInvitation: RenewInvitationUseCase
  // Holds every key of the console: the authority is not what these cases are about.
  const actor: RenewInvitationInput['actor'] = {
    permissions: PERMISSIONS.map((permission) => permission.key),
    user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
  }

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
    renewInvitation = database.get(RenewInvitationUseCase)
  })

  databaseTest('reopens a lapsed offer under a new token and deadline', async () => {
    const acme = await organization('acme')
    const lapsed = await invited(acme.organization_id, 'ana@acme.test', {
      expires_at: new Date(now() - DAY),
      status: 'expired',
    })

    await renewInvitation.execute({
        actor,
      invitation_id: lapsed.invitation_id,
// turystack:if invite_email || invite_whatsapp
      locale: 'en',
// turystack:end
      organization_id: acme.organization_id,
    }, SYSTEM)

    const stored = await database
      .repository('iam_invitation')
      .findByIdOrThrow(lapsed.invitation_id, () => new Error('gone'), SYSTEM)

    expect(stored.status).toBe('pending')
    expect(stored.token_hash).not.toBe(lapsed.token_hash)
    expect(stored.expires_at.getTime()).toBeGreaterThan(now())
    expect(stored.updated_at).not.toEqual(lapsed.updated_at)
// turystack:if invite_email || invite_whatsapp

    const [, sent] =
      vi.mocked(database.get(NotificationService).send).mock.calls.at(-1) ?? []

    // A renewal is its own fact: keyed by the write, never by the offer it reopens.
    expect(sent?.identifier).toBe(
// turystack:if invite_whatsapp && !invite_email
      `${eventIdentifier(lapsed.invitation_id, stored.updated_at)}#whatsapp`,
// turystack:else
      eventIdentifier(lapsed.invitation_id, stored.updated_at),
// turystack:end
    )
    expect(sent?.identifier).not.toBe(eventIdentifier(lapsed.invitation_id))
// turystack:end
  })

  databaseTest('refuses to reopen a lapsed offer while another is pending to the same address', async () => {
    const acme = await organization('acme')
    const lapsed = await invited(acme.organization_id, 'ana@acme.test', {
      status: 'expired',
    })

    await database.repository('iam_invitation').insert({
      ...mockInvitedContact('ana@acme.test'),
      expires_at: new Date(now() + DAY),
      organization_id: acme.organization_id,
      role_id: lapsed.role_id,
      status: 'pending',
      token_hash: Invitation.hashToken('the-newer-offer'),
      user_id: null,
// turystack:if workspaces
      workspace_id: null,
// turystack:end
    }, SYSTEM)

    await expect(
      renewInvitation.execute({
        actor,
        invitation_id: lapsed.invitation_id,
// turystack:if invite_email || invite_whatsapp
        locale: 'en',
// turystack:end
        organization_id: acme.organization_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.invitationPending)
  })

  databaseTest('answers not found for another organization’s offer, and leaves its token as it was', async () => {
    const acme = await organization('acme')
    const other = await organization('other')
    const offer = await invited(other.organization_id, 'ana@acme.test')
    const reader = {
      kind: 'team',
      organization_id: acme.organization_id,
    } as const

    await expect(
      renewInvitation.execute({
        actor,
        invitation_id: offer.invitation_id,
// turystack:if invite_email || invite_whatsapp
        locale: 'en',
// turystack:end
        organization_id: other.organization_id,
      }, { reader }),
    ).rejects.toThrow(iamExceptions.invitationNotFound)

    const stored = await database
      .repository('iam_invitation')
      .findByIdOrThrow(offer.invitation_id, () => new Error('gone'), SYSTEM)

    expect(stored.token_hash).toBe(offer.token_hash)
  })

  databaseTest('refuses a role removed since the offer, and one above the person’s own', async () => {
    const acme = await organization('acme')
    const offer = await invited(acme.organization_id, 'ana@acme.test')
    const renew = (permissions: RenewInvitationInput['actor']['permissions']) =>
      renewInvitation.execute({
        actor: {
          ...actor,
          permissions,
        },
        invitation_id: offer.invitation_id,
// turystack:if invite_email || invite_whatsapp
        locale: 'en',
// turystack:end
        organization_id: acme.organization_id,
      }, SYSTEM)

    await expect(renew([])).rejects.toThrow(iamExceptions.roleAboveYours)
    await database.repository('iam_role').softDeleteById(offer.role_id, SYSTEM)
    await expect(renew(actor.permissions)).rejects.toThrow(iamExceptions.roleUnavailable)
  })
})
