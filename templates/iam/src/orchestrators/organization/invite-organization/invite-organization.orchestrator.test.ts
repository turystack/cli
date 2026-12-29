// turystack:file-if company_invite_only
import { ConfigService } from '@turystack/nestjs-config'
import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
// turystack:if invite_email || invite_whatsapp
import { NotificationService } from '@turystack/nestjs-notifications'
// turystack:end
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { describe, expect, it, vi } from 'vitest'

import { iamTables } from '@/database.tables.js'
import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { SeedIam } from '@/support/iam.seed.js'

import { mockOrganization } from '@/entities/organization/index.js'
import { FOUNDER_PERMISSION_KEYS, FOUNDER_ROLE_KEY, mockRole } from '@/entities/role/index.js'
// turystack:if invite_email || invite_whatsapp
import { mockUser, mockUserContacts } from '@/entities/user/index.js'
// turystack:else
import { mockUserContacts } from '@/entities/user/index.js'
// turystack:end
import { InviteFirstOwnerOrchestrator } from '@/orchestrators/invitation/invite-first-owner/index.js'
import { InviteOrganizationOrchestrator } from '@/orchestrators/organization/invite-organization/index.js'
import { CreateInvitationUseCase } from '@/use-cases/invitation/create-invitation/index.js'
import { VerifyNoPendingInvitationUseCase } from '@/use-cases/invitation/verify-no-pending-invitation/index.js'
import { ListTeamUserIdsUseCase } from '@/use-cases/membership/list-team-user-ids/index.js'
import { CreateOrganizationUseCase } from '@/use-cases/organization/create-organization/index.js'
import { GetCustomerOrganizationUseCase } from '@/use-cases/organization/get-customer-organization/index.js'
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
// turystack:if invite_email || invite_whatsapp
import { FindUserUseCase } from '@/use-cases/user/find-user/index.js'
import { GetUserUseCase } from '@/use-cases/user/get-user/index.js'
// turystack:end
// turystack:if workspaces
import { CreateWorkspaceUseCase } from '@/use-cases/workspace/create-workspace/index.js'
// turystack:end

const SYSTEM = {
  reader: systemReader(),
}

const OPERATOR = {
  reader: {
    kind: 'operator',
  },
} as const

const actor: Actor = {
  permissions: FOUNDER_PERMISSION_KEYS,
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

const organization = mockOrganization()

const founder = mockRole({
  key: FOUNDER_ROLE_KEY,
})

function inviteOrganization() {
  const createOrganization = {
    execute: vi.fn().mockResolvedValue(organization),
  }
// turystack:if workspaces
  const createWorkspace = {
    execute: vi.fn(),
  }
// turystack:end
  const getShippedRole = {
    execute: vi.fn().mockResolvedValue(founder),
  }
// turystack:if invite_email || invite_whatsapp
  const findUser = {
    execute: vi.fn().mockResolvedValue(undefined),
  }
  const getUser = {
    execute: vi.fn().mockResolvedValue(
      mockUser({
        locale: 'pt-br',
      }),
    ),
  }
// turystack:end
  const createInvitation = {
    execute: vi.fn().mockResolvedValue({
      __INVITED_CONTACT__: '__INVITED_VALUE__',
    }),
  }

  return {
    createInvitation,
    createOrganization,
// turystack:if workspaces
    createWorkspace,
// turystack:end
// turystack:if invite_email || invite_whatsapp
    findUser,
// turystack:end
    inviteOrganization: new InviteOrganizationOrchestrator(
      createOrganization as unknown as CreateOrganizationUseCase,
// turystack:if workspaces
      createWorkspace as unknown as CreateWorkspaceUseCase,
// turystack:end
      getShippedRole as unknown as GetShippedRoleUseCase,
// turystack:if invite_email || invite_whatsapp
      findUser as unknown as FindUserUseCase,
      getUser as unknown as GetUserUseCase,
// turystack:end
      createInvitation as unknown as CreateInvitationUseCase,
    ),
  }
}

const input: Parameters<InviteOrganizationOrchestrator['execute']>[0] = {
  actor,
  __INVITED_CONTACT__: '__INVITED_VALUE__',
  name: 'Acme Viagens',
}

describe('InviteOrganizationOrchestrator', () => {
  it('creates the organization and invites its first owner', async () => {
    const orchestrator = inviteOrganization()

    await expect(
      orchestrator.inviteOrganization.execute(input, SYSTEM),
    ).resolves.toEqual({
      ...organization.describe(),
      invitation: {
        __INVITED_CONTACT__: '__INVITED_VALUE__',
      },
    })
    expect(orchestrator.createOrganization.execute).toHaveBeenCalledWith({
      name: 'Acme Viagens',
    }, SYSTEM)
// turystack:if workspaces
    expect(orchestrator.createWorkspace.execute).toHaveBeenCalledWith({
      is_default: true,
      name: organization.name,
      organization_id: organization.organization_id,
    }, SYSTEM)
// turystack:end
    expect(orchestrator.createInvitation.execute).toHaveBeenCalledWith({
      actor,
      already_member: false,
      __INVITED_CONTACT__: '__INVITED_VALUE__',
// turystack:if invite_email || invite_whatsapp
      locale: 'pt-br',
// turystack:end
      organization,
      role: {
        key: founder.key,
        keys: FOUNDER_PERMISSION_KEYS,
        name: founder.name,
        role_id: founder.role_id,
      },
// turystack:if workspaces
      workspace: null,
// turystack:end
    }, SYSTEM)
  })

// turystack:if invite_email || invite_whatsapp
  it('writes to someone with an account in their own language', async () => {
    const orchestrator = inviteOrganization()

    orchestrator.findUser.execute.mockResolvedValue(
      mockUser({
        locale: 'es',
      }),
    )

    await orchestrator.inviteOrganization.execute(input, SYSTEM)

    expect(orchestrator.createInvitation.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        locale: 'es',
      }), SYSTEM,
    )
  })

// turystack:end

  it('invites nobody when the organization is refused', async () => {
    const orchestrator = inviteOrganization()

    orchestrator.createOrganization.execute.mockRejectedValue(
      new iamExceptions.slugTaken(),
    )

    await expect(
      orchestrator.inviteOrganization.execute(input, SYSTEM),
    ).rejects.toThrow(iamExceptions.slugTaken)
    expect(orchestrator.createInvitation.execute).not.toHaveBeenCalled()
  })
})

describe('InviteOrganizationOrchestrator, on the database', () => {
// turystack:if invite_email || invite_whatsapp
  const notificationService = {
    send: vi.fn(),
  }

// turystack:end
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      CreateInvitationUseCase,
      CreateOrganizationUseCase,
// turystack:if workspaces
      CreateWorkspaceUseCase,
// turystack:end
// turystack:if invite_email || invite_whatsapp
      FindUserUseCase,
// turystack:end
      GetCustomerOrganizationUseCase,
      GetShippedRoleUseCase,
// turystack:if invite_email || invite_whatsapp
      GetUserUseCase,
// turystack:end
      InviteFirstOwnerOrchestrator,
      InviteOrganizationOrchestrator,
      ListTeamUserIdsUseCase,
      VerifyNoPendingInvitationUseCase,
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
  let operator: Actor

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase

    const user = await database.repository('iam_user').insert({
      ...mockUserContacts('operator@acme.test'),
      name: 'Operator',
    }, SYSTEM)

    operator = {
      permissions: FOUNDER_PERMISSION_KEYS,
      user_id: user.user_id,
    }
  })

// turystack:if workspaces
  databaseTest('stores the organization, its default workspace and the offer of its founder’s role, with nobody in it yet', async () => {
// turystack:else
  databaseTest('stores the organization and the offer of its founder’s role, with nobody in it yet', async () => {
// turystack:end
    const organizationCreated = await database.get(InviteOrganizationOrchestrator).execute({
      ...input,
      actor: operator,
    }, OPERATOR)

    expect(organizationCreated).toMatchObject({
      invitation: {
        can: {
          resend: {
            allowed: true,
          },
          revoke: {
            allowed: true,
          },
        },
        role: {
          key: FOUNDER_ROLE_KEY,
        },
        status: 'pending',
      },
      kind: 'customer',
      name: 'Acme Viagens',
      slug: 'acme-viagens',
    })
// turystack:if workspaces
    await expect(
      database.repository('iam_workspace').findMany({
        reader: SYSTEM.reader,
        where: (fields, { eq }) =>
          eq(fields.organization_id, organizationCreated.organization_id),
      }),
    ).resolves.toMatchObject([
      {
        is_default: true,
        name: 'Acme Viagens',
      },
    ])
// turystack:end
    await expect(
      database.repository('iam_invitation').findMany({
        reader: SYSTEM.reader,
        where: (fields, { eq }) =>
          eq(fields.organization_id, organizationCreated.organization_id),
      }),
    ).resolves.toMatchObject([
      {
        __INVITED_CONTACT__: '__INVITED_VALUE__',
        status: 'pending',
      },
    ])
    await expect(
      database.repository('iam_membership').exists({
        reader: SYSTEM.reader,
        where: (fields, { eq }) =>
          eq(fields.organization_id, organizationCreated.organization_id),
      }),
    ).resolves.toBe(false)
  })

  databaseTest('keeps no organization when its owner cannot be invited', async () => {
    await expect(
      database.get(InviteOrganizationOrchestrator).execute({
        ...input,
        actor: {
          ...operator,
          permissions: [],
        },
      }, OPERATOR),
    ).rejects.toThrow(iamExceptions.roleAboveYours)
    await expect(
      database.repository('iam_organization').exists({
        reader: SYSTEM.reader,
        where: (fields, { eq }) => eq(fields.name, 'Acme Viagens'),
      }),
    ).resolves.toBe(false)
  })

  databaseTest('invites another first owner while nobody joined or was invited, and refuses once someone belongs', async () => {
    const organizationCreated = await database.get(InviteOrganizationOrchestrator).execute({
      ...input,
      actor: operator,
    }, OPERATOR)

    await database.repository('iam_invitation').updateMany({
      data: {
        status: 'revoked',
      },
      reader: SYSTEM.reader,
      where: (fields, { eq }) =>
        eq(
          fields.invitation_id,
          organizationCreated.invitation.invitation_id,
        ),
    })

    const again = {
      actor: operator,
      __INVITED_CONTACT__: '__INVITED_VALUE__',
      organization_id: organizationCreated.organization_id,
    }

    await expect(
      database.get(InviteFirstOwnerOrchestrator).execute(again, OPERATOR),
    ).resolves.toMatchObject({
      status: 'pending',
    })

    await expect(
      database.get(InviteFirstOwnerOrchestrator).execute(again, OPERATOR),
    ).rejects.toThrow(iamExceptions.invitationPending)

    await database.repository('iam_invitation').updateMany({
      data: {
        status: 'accepted',
      },
      reader: SYSTEM.reader,
      where: (fields, { eq }) =>
        eq(fields.organization_id, organizationCreated.organization_id),
    })

    const role = await database.get(GetShippedRoleUseCase).execute({
      key: FOUNDER_ROLE_KEY,
    }, SYSTEM)

    await database.repository('iam_membership').insert({
      organization_id: organizationCreated.organization_id,
      role_id: role.role_id,
      user_id: operator.user_id,
    }, SYSTEM)

    await expect(
      database.get(InviteFirstOwnerOrchestrator).execute(again, OPERATOR),
    ).rejects.toThrow(iamExceptions.organizationHasOwner)
  })
})
