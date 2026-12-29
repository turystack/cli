import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { ConfigService } from '@turystack/nestjs-config'
import { fixedClock } from '@turystack/nestjs-context/testing'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
// turystack:if invite_email || invite_whatsapp
import { NotificationService } from '@turystack/nestjs-notifications'
// turystack:end
import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'
// turystack:if invite_email || invite_whatsapp
import { invitationTopic } from '@/notifications/invitation.topic.js'
// turystack:end
import {
  Invitation,
  InvitationCreated,
  mockInvitation,
} from '@/entities/invitation/index.js'
import { CreateInvitationUseCase } from '@/use-cases/invitation/create-invitation/index.js'
import { ContextModule } from '@turystack/nestjs-context'
import type { Repository } from '@turystack/nestjs-database'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { SeedIam } from '@/support/iam.seed.js'
import { iamTables } from '@/database.tables.js'
import type { Organization } from '@/entities/organization/index.js'
import { Role } from '@/entities/role/index.js'
import { GetAssignableRoleUseCase } from '@/use-cases/role/get-assignable-role/index.js'
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import type { CreateInvitationInput } from '@/use-cases/invitation/create-invitation/create-invitation.types.js'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const NOW = new Date('2026-09-07T09:41:00.000Z')

const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'

const actor: Actor = {
  permissions: [
    'console:member.invite',
    'console:member.read',
  ],
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

const input: CreateInvitationInput = {
  actor,
  already_member: false,
  __INVITED_CONTACT__: '__TYPED_VALUE__',
// turystack:if invite_email || invite_whatsapp
  locale: 'pt-br',
// turystack:end
  organization: {
    name: 'Acme Viagens',
    organization_id: ORGANIZATION_ID,
  },
  role: {
    key: 'member',
    keys: [
      'console:member.read',
    ],
    name: 'Member',
    role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
  },
// turystack:if workspaces
  workspace: null,
// turystack:end
} as const

function issueInvitation(pending = false) {
  const invitationRepository = fakeRepository<'iam_invitation'>({
    exists: pending,
    insert: mockInvitation(),
    updateMany: [],
  })
  const notificationService = {
    send: vi.fn().mockResolvedValue(undefined),
  }

  return {
    notificationService,
    invitationRepository,
    issueInvitation: new CreateInvitationUseCase(
      invitationRepository,
      fixedClock(NOW),
// turystack:if invite_email || invite_whatsapp
      notificationService as unknown as NotificationService,
// turystack:end
      new ConfigService({
        AUTH_APP_URL: 'http://auth.acme.test',
      }),
      publisherService,
    ),
  }
}

describe('CreateInvitationUseCase', () => {
  it('stores only the hash of the token and mails the link the auth application opens, in the invitee’s language', async () => {
    const {
// turystack:if invite_email || invite_whatsapp
      notificationService,
// turystack:end
      invitationRepository,
      issueInvitation: issue,
    } = issueInvitation()

    const described = await issue.execute(input, SYSTEM)

    const [row] = vi.mocked(invitationRepository.insert).mock.calls[0] ?? []
// turystack:if invite_email || invite_whatsapp
    const [topic, sent] =
      vi.mocked(notificationService.send).mock.calls[0] ?? []
    const token = String(sent?.payload.token)
// turystack:else
    const token = String(
      new URL(described.link).searchParams.get('token'),
    )
// turystack:end

    expect(row).toEqual({
      __INVITED_CONTACT__: '__INVITED_VALUE__',
// turystack:if invite_proof && invite_email
      email_proof_hash: Invitation.hashToken(String(token.split('.')[1])),
// turystack:end
      expires_at: new Date('2026-09-14T09:41:00.000Z'),
// turystack:if invite_to_email && invite_to_phone
      phone: null,
// turystack:end
// turystack:if invite_proof && invite_whatsapp && invite_email
      phone_proof_hash: expect.any(String),
// turystack:end
// turystack:if invite_proof && invite_whatsapp && !invite_email
      phone_proof_hash: Invitation.hashToken(String(token.split('.')[1])),
// turystack:end
      organization_id: ORGANIZATION_ID,
      role_id: input.role.role_id,
      status: 'pending',
      token_hash: Invitation.hashToken(token),
      user_id: null,
// turystack:if workspaces
      workspace_id: null,
// turystack:end
    })
    expect(row?.token_hash).not.toContain(token)
// turystack:if invite_email || invite_whatsapp
    expect(topic).toBe(invitationTopic)
    expect(sent).toEqual({
      // The invitation and its persisted updated_at; the event keeps the id alone.
// turystack:if invite_whatsapp && !invite_email
      identifier: 'ivt_00UTbTTDU02sfpk6uHV95NzM#2026-09-01T14:20:02.000Z#whatsapp',
// turystack:else
      identifier: 'ivt_00UTbTTDU02sfpk6uHV95NzM#2026-09-01T14:20:02.000Z',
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
      role: {
        key: 'member',
        name: 'Member',
      },
      status: 'pending',
// turystack:if workspaces
      workspace: null,
// turystack:end
    })
    expect(publisherService.publish).toHaveBeenCalledWith(
      InvitationCreated,
      expect.objectContaining({
        invitation_id: 'ivt_00UTbTTDU02sfpk6uHV95NzM',
      }),
    )
  })

// turystack:if workspaces
  it('invites into the workspace asked', async () => {
    const { invitationRepository, issueInvitation: issue } = issueInvitation()
    const workspace: { name: string; workspace_id: PrefixedId<'wks'> } = {
      name: 'Operações',
      workspace_id: 'wks_00UTbSSHa02u9JdR1lZSjsKO',
    }

    const described = await issue.execute({
      ...input,
      workspace,
    }, SYSTEM)

    expect(invitationRepository.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        workspace_id: workspace.workspace_id,
      }), SYSTEM,
    )
    expect(described.workspace).toEqual(workspace)
  })
// turystack:end

  it('closes a lapsed pending offer to the same address before checking for one', async () => {
    const { invitationRepository, issueInvitation: issue } = issueInvitation()

    await issue.execute(input, SYSTEM)

    const [lapsed] =
      vi.mocked(invitationRepository.updateMany).mock.calls[0] ?? []
    const [pending] = vi.mocked(invitationRepository.exists).mock.calls[0] ?? []

    expect(lapsed?.data).toEqual({
      status: 'expired',
    })
    expect(readQuery(lapsed).where).toEqual({
      and: [
        {
          eq: [
            'organization_id',
            ORGANIZATION_ID,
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
          lte: [
            'expires_at',
            NOW,
          ],
        },
      ],
    })
    expect(readQuery(pending).where).toEqual({
      and: [
        {
          eq: [
            'organization_id',
            ORGANIZATION_ID,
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
      ],
    })
  })

// turystack:if invite_email && invite_whatsapp
  it('sends to every contact given, each by a link that proves only its own', async () => {
    const { notificationService, issueInvitation: issue } = issueInvitation()

    await issue.execute({
      ...input,
      email: 'bia@acme.test',
      phone: '+5511998877660',
    }, SYSTEM)

    const sends = vi
      .mocked(notificationService.send)
      .mock.calls.map(([, sent]) => sent)
    const [byEmail, byPhone] = sends.map((sent) => sent.payload.token.split('.'))

    expect(sends.map((sent) => sent.recipient_contacts)).toEqual([
      [
        {
          email: 'bia@acme.test',
          locale: 'pt-br',
        },
      ],
      [
        {
          locale: 'pt-br',
          phone: '+5511998877660',
        },
      ],
    ])
    expect(byEmail[0]).toBe(byPhone[0])
    expect(byEmail[1]).not.toBe(byPhone[1])
  })

// turystack:end
// turystack:if invite_link
  it('hands whoever invites a link that proves no contact', async () => {
    const { issueInvitation: issue } = issueInvitation()
    const { link } = await issue.execute(input, SYSTEM)

    expect(new URL(link).searchParams.get('token')).not.toContain('.')
  })

// turystack:end
  it('refuses a second offer while one is pending, and sends nothing', async () => {
    const {
      notificationService,
      invitationRepository,
      issueInvitation: issue,
    } = issueInvitation(true)

    await expect(issue.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.invitationPending,
    )
    expect(invitationRepository.insert).not.toHaveBeenCalled()
    expect(notificationService.send).not.toHaveBeenCalled()
  })

  it('refuses a role granting a key the inviter lacks, and writes nothing', async () => {
    const {
      notificationService,
      invitationRepository,
      issueInvitation: issue,
    } = issueInvitation()

    await expect(
      issue.execute({
        ...input,
        role: {
          ...input.role,
          keys: [
            'console:member.read',
            'console:organization.update',
          ],
        },
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleAboveYours)
    expect(invitationRepository.updateMany).not.toHaveBeenCalled()
    expect(invitationRepository.insert).not.toHaveBeenCalled()
    expect(notificationService.send).not.toHaveBeenCalled()
  })

  it('refuses an address that is already a member, and writes nothing', async () => {
    const {
      notificationService,
      invitationRepository,
      issueInvitation: issue,
    } = issueInvitation()

    await expect(
      issue.execute({
        ...input,
        already_member: true,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.alreadyMember)
    expect(invitationRepository.updateMany).not.toHaveBeenCalled()
    expect(invitationRepository.insert).not.toHaveBeenCalled()
    expect(notificationService.send).not.toHaveBeenCalled()
  })
})

describe('CreateInvitationUseCase, on the database', () => {
  const actor: Actor = {
    permissions: Role.grantedKeys([
      'console:member.invite',
      'console:member.read',
      'console:organization.read',
      'console:profile.read',
      'console:profile.update',
      'console:role.read',
// turystack:if workspaces
      'console:workspace.read',
// turystack:end
    ]),
    user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
  }

  const notificationService = {
    send: vi.fn().mockResolvedValue(undefined),
  }

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      GetAssignableRoleUseCase,
      GetShippedRoleUseCase,
      CreateInvitationUseCase,
      SeedIam,
// turystack:if invite_email || invite_whatsapp
      {
        provide: NotificationService,
        useValue: notificationService,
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
  let issueInvitation: CreateInvitationUseCase
  let invitationRepository: Repository<'iam_invitation'>
  let organization: Organization

  async function issue(__INVITED_CONTACT__: string) {
    const member = await database.get(GetShippedRoleUseCase).execute({
      key: 'member',
    }, SYSTEM)
    const role = await database.get(GetAssignableRoleUseCase).execute({
      organization_id: organization.organization_id,
      role_id: member.role_id,
    }, SYSTEM)

    return issueInvitation.execute({
      actor,
      already_member: false,
      __INVITED_CONTACT__,
// turystack:if invite_email || invite_whatsapp
      locale: 'en',
// turystack:end
      organization,
      role,
// turystack:if workspaces
      workspace: null,
// turystack:end
    }, SYSTEM)
  }


  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    issueInvitation = database.get(CreateInvitationUseCase)
    invitationRepository = database.repository('iam_invitation')

    notificationService.send.mockClear()
    organization = await database.repository('iam_organization')
      .insert({
        kind: 'customer',
        name: 'Acme Viagens',
        slug: 'acme-viagens',
      }, SYSTEM)
  })

  databaseTest('stores the pending offer under the hash of the token the mail carries', async () => {
    const described = await issue('__TYPED_VALUE__')
// turystack:if invite_email || invite_whatsapp
    const [, sent] = notificationService.send.mock.calls[0] ?? []
    const { token } = sent.payload
// turystack:end
// turystack:if !invite_email && !invite_whatsapp
    const token = String(
      new URL(described.link).searchParams.get('token'),
    )
// turystack:end
    const stored = await invitationRepository.findMany(SYSTEM)

    expect(stored).toEqual([
      expect.objectContaining({
        __INVITED_CONTACT__: '__INVITED_VALUE__',
        invitation_id: described.invitation_id,
        organization_id: organization.organization_id,
        status: 'pending',
      }),
    ])
    expect(
      await invitationRepository.exists({ ...SYSTEM,
        where: (fields, { eq }) =>
          eq(fields.token_hash, Invitation.hashToken(token)),
      }),
    ).toBe(true)
    expect(described.role.key).toBe('member')
  })

  databaseTest('refuses a second offer to the same address while the first is pending', async () => {
    await issue('__INVITED_VALUE__')

    await expect(issue('__TYPED_VALUE__')).rejects.toThrow(
      iamExceptions.invitationPending,
    )
    expect(await invitationRepository.count(SYSTEM)).toBe(1)
// turystack:if invite_email || invite_whatsapp
    expect(notificationService.send).toHaveBeenCalledOnce()
// turystack:end
  })

  databaseTest('closes a lapsed pending offer as expired and issues a new one', async () => {
    const first = await issue('__INVITED_VALUE__')

    await invitationRepository.updateById(first.invitation_id, {
      expires_at: new Date('2020-01-01T00:00:00.000Z'),
    }, SYSTEM)

    const second = await issue('__INVITED_VALUE__')
    const statuses = Object.fromEntries(
      (await invitationRepository.findMany(SYSTEM)).map((invitation) => [
        invitation.invitation_id,
        invitation.status,
      ]),
    )

    expect(statuses).toEqual({
      [first.invitation_id]: 'expired',
      [second.invitation_id]: 'pending',
    })
  })

  databaseTest(
    'holds one pending offer per address in the database itself',
    {
      meta: {
        committed: true,
      },
    },
    async () => {
    const first = await issue('__INVITED_VALUE__')
    const stored = await invitationRepository.findByIdOrThrow(
      first.invitation_id,
      () => new Error('no invitation stored'), SYSTEM,
    )

    await expect(
      invitationRepository.insert({
        __INVITED_CONTACT__: '__INVITED_VALUE__',
        expires_at: new Date('2100-01-01T00:00:00.000Z'),
        organization_id: organization.organization_id,
        role_id: stored.role_id,
        status: 'pending',
        token_hash: Invitation.hashToken('another-token'),
        user_id: null,
// turystack:if workspaces
        workspace_id: null,
// turystack:end
      }, SYSTEM),
    ).rejects.toMatchObject({
      cause: {
        constraint: '__INVITED_KEY__',
      },
    })
    await expect(
      invitationRepository.insert({
        __INVITED_CONTACT__: '__INVITED_VALUE__',
        expires_at: new Date('2100-01-01T00:00:00.000Z'),
        organization_id: organization.organization_id,
        role_id: stored.role_id,
        status: 'revoked',
        token_hash: Invitation.hashToken('a-revoked-token'),
        user_id: null,
// turystack:if workspaces
        workspace_id: null,
// turystack:end
      }, SYSTEM),
    ).resolves.toMatchObject({
      status: 'revoked',
    })
  })
})
