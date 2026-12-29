// turystack:file-if company_invite_only
import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'

import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockOrganization } from '@/entities/organization/index.js'
import { FOUNDER_PERMISSION_KEYS, FOUNDER_ROLE_KEY, mockRole } from '@/entities/role/index.js'
// turystack:if invite_email || invite_whatsapp
import { mockUser, type User } from '@/entities/user/index.js'
// turystack:else
import type { User } from '@/entities/user/index.js'
// turystack:end
import { InviteFirstOwnerOrchestrator } from '@/orchestrators/invitation/invite-first-owner/index.js'
import type { CreateInvitationUseCase } from '@/use-cases/invitation/create-invitation/index.js'
import type { VerifyNoPendingInvitationUseCase } from '@/use-cases/invitation/verify-no-pending-invitation/index.js'
import type { ListTeamUserIdsUseCase } from '@/use-cases/membership/list-team-user-ids/index.js'
import type { GetCustomerOrganizationUseCase } from '@/use-cases/organization/get-customer-organization/index.js'
import type { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
// turystack:if invite_email || invite_whatsapp
import type { FindUserUseCase } from '@/use-cases/user/find-user/index.js'
import type { GetUserUseCase } from '@/use-cases/user/get-user/index.js'
// turystack:end

const SYSTEM = {
  reader: systemReader(),
}

const organization = mockOrganization()

const founder = mockRole({
  key: FOUNDER_ROLE_KEY,
})

const actor: Actor = {
  permissions: FOUNDER_PERMISSION_KEYS,
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

const input: Parameters<InviteFirstOwnerOrchestrator['execute']>[0] = {
  actor,
  __INVITED_CONTACT__: '__INVITED_VALUE__',
  organization_id: organization.organization_id,
}

function inviteFirstOwner(
  people: {
// turystack:if invite_email || invite_whatsapp
    invitee?: User
// turystack:end
    memberIds?: User['user_id'][]
  } = {},
) {
  const getCustomerOrganization = {
    execute: vi.fn().mockResolvedValue(organization),
  }
  const listTeamUserIds = {
    execute: vi.fn().mockResolvedValue(people.memberIds ?? []),
  }
  const verifyNoPendingInvitation = {
    execute: vi.fn().mockResolvedValue(undefined),
  }
  const getShippedRole = {
    execute: vi.fn().mockResolvedValue(founder),
  }
// turystack:if invite_email || invite_whatsapp
  const findUser = {
    execute: vi.fn().mockResolvedValue(people.invitee),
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
// turystack:if invite_email || invite_whatsapp
    getUser,
// turystack:end
    getCustomerOrganization,
    getShippedRole,
    inviteFirstOwner: new InviteFirstOwnerOrchestrator(
      getCustomerOrganization as unknown as GetCustomerOrganizationUseCase,
      listTeamUserIds as unknown as ListTeamUserIdsUseCase,
      verifyNoPendingInvitation as unknown as VerifyNoPendingInvitationUseCase,
      getShippedRole as unknown as GetShippedRoleUseCase,
// turystack:if invite_email || invite_whatsapp
      findUser as unknown as FindUserUseCase,
      getUser as unknown as GetUserUseCase,
// turystack:end
      createInvitation as unknown as CreateInvitationUseCase,
    ),
    listTeamUserIds,
    verifyNoPendingInvitation,
  }
}

describe('InviteFirstOwnerOrchestrator', () => {
  it('invites the contact as the founder of an organization nobody joined', async () => {
    const { createInvitation, getShippedRole, inviteFirstOwner: invite, listTeamUserIds } =
      inviteFirstOwner()

    await expect(invite.execute(input, SYSTEM)).resolves.toEqual({
      __INVITED_CONTACT__: '__INVITED_VALUE__',
    })
    expect(listTeamUserIds.execute).toHaveBeenCalledWith({
      organization_id: organization.organization_id,
      permission: null,
    }, SYSTEM)
    expect(getShippedRole.execute).toHaveBeenCalledWith({
      key: FOUNDER_ROLE_KEY,
    }, SYSTEM)
    expect(createInvitation.execute).toHaveBeenCalledWith({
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
    const { createInvitation, getUser, inviteFirstOwner: invite } =
      inviteFirstOwner({
        invitee: mockUser({
          locale: 'es',
        }),
      })

    await invite.execute(input, SYSTEM)

    expect(getUser.execute).not.toHaveBeenCalled()
    expect(createInvitation.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        locale: 'es',
      }), SYSTEM,
    )
  })

// turystack:end
  it('refuses an organization someone already belongs to, and invites nobody', async () => {
    const { createInvitation, inviteFirstOwner: invite } = inviteFirstOwner({
      memberIds: [
        'usr_00UTbTGAj02vptbQdLyYx7M9',
      ],
    })

    await expect(invite.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.organizationHasOwner,
    )
    expect(createInvitation.execute).not.toHaveBeenCalled()
  })

  it('refuses a second first owner while the first invitation can still be accepted', async () => {
    const { createInvitation, inviteFirstOwner: invite, verifyNoPendingInvitation } =
      inviteFirstOwner()

    verifyNoPendingInvitation.execute.mockRejectedValue(
      new iamExceptions.invitationPending(),
    )

    await expect(invite.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.invitationPending,
    )
    expect(createInvitation.execute).not.toHaveBeenCalled()
  })

  it('invites nobody to the organization of the platform', async () => {
    const { createInvitation, getCustomerOrganization, inviteFirstOwner: invite } =
      inviteFirstOwner()

    getCustomerOrganization.execute.mockRejectedValue(
      new iamExceptions.organizationOutsideClient(),
    )

    await expect(invite.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.organizationOutsideClient,
    )
    expect(createInvitation.execute).not.toHaveBeenCalled()
  })
})
