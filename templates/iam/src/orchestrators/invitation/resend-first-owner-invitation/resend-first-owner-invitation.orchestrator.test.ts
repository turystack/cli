// turystack:file-if company_invite_only
import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'

import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockOrganization } from '@/entities/organization/index.js'
import { FOUNDER_PERMISSION_KEYS } from '@/entities/role/index.js'
// turystack:if invite_email || invite_whatsapp
import { mockUser, type User } from '@/entities/user/index.js'
// turystack:end
import { ResendFirstOwnerInvitationOrchestrator } from '@/orchestrators/invitation/resend-first-owner-invitation/index.js'
import type { GetInvitationUseCase } from '@/use-cases/invitation/get-invitation/index.js'
import type { RenewInvitationUseCase } from '@/use-cases/invitation/renew-invitation/index.js'
import type { VerifyNoPendingInvitationUseCase } from '@/use-cases/invitation/verify-no-pending-invitation/index.js'
import type { ListTeamUserIdsUseCase } from '@/use-cases/membership/list-team-user-ids/index.js'
import type { GetCustomerOrganizationUseCase } from '@/use-cases/organization/get-customer-organization/index.js'
// turystack:if invite_email || invite_whatsapp
import type { FindUserUseCase } from '@/use-cases/user/find-user/index.js'
import type { GetUserUseCase } from '@/use-cases/user/get-user/index.js'
// turystack:end

const SYSTEM = {
  reader: systemReader(),
}

const LOCKED = {
  lock: 'update',
  reader: SYSTEM.reader,
}

const organization = mockOrganization()

const actor: Actor = {
  permissions: FOUNDER_PERMISSION_KEYS,
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

const input: Parameters<ResendFirstOwnerInvitationOrchestrator['execute']>[0] = {
  actor,
  invitation_id: 'ivt_00UTbTTDU02sfpk6uHV95NzM',
  organization_id: organization.organization_id,
}

function resendFirstOwnerInvitation(
  people: {
// turystack:if invite_email || invite_whatsapp
    invitee?: User
// turystack:end
    memberIds?: Actor['user_id'][]
  } = {},
) {
  const getInvitation = {
    execute: vi.fn().mockResolvedValue({
      __INVITED_CONTACT__: '__INVITED_VALUE__',
// turystack:if invite_to_email && invite_to_phone
      phone: null,
// turystack:end
    }),
  }
  const getCustomerOrganization = {
    execute: vi.fn().mockResolvedValue(organization),
  }
  const verifyNoPendingInvitation = {
    execute: vi.fn().mockResolvedValue(undefined),
  }
  const listTeamUserIds = {
    execute: vi.fn().mockResolvedValue(people.memberIds ?? []),
  }
// turystack:if invite_email || invite_whatsapp
  const findUser = {
    execute: vi.fn().mockResolvedValue(people.invitee),
  }
  const getUser = {
    execute: vi.fn().mockResolvedValue(
      mockUser({
        locale: 'fr',
      }),
    ),
  }
// turystack:end
  const renewInvitation = {
    execute: vi.fn().mockResolvedValue({
      status: 'pending',
    }),
  }

  return {
    getCustomerOrganization,
    getInvitation,
    orchestrator: new ResendFirstOwnerInvitationOrchestrator(
      getInvitation as unknown as GetInvitationUseCase,
      getCustomerOrganization as unknown as GetCustomerOrganizationUseCase,
      verifyNoPendingInvitation as unknown as VerifyNoPendingInvitationUseCase,
      listTeamUserIds as unknown as ListTeamUserIdsUseCase,
// turystack:if invite_email || invite_whatsapp
      findUser as unknown as FindUserUseCase,
      getUser as unknown as GetUserUseCase,
// turystack:end
      renewInvitation as unknown as RenewInvitationUseCase,
    ),
    renewInvitation,
    verifyNoPendingInvitation,
  }
}

describe('ResendFirstOwnerInvitationOrchestrator', () => {
  it('renews it holding the invitation and the organization, whatever else is pending there', async () => {
    const resend = resendFirstOwnerInvitation()

    await expect(resend.orchestrator.execute(input, SYSTEM)).resolves.toEqual({
      status: 'pending',
    })
    expect(resend.getInvitation.execute).toHaveBeenCalledWith(input, LOCKED)
    expect(resend.getCustomerOrganization.execute).toHaveBeenCalledWith({
      organization_id: organization.organization_id,
    }, LOCKED)
    expect(resend.verifyNoPendingInvitation.execute).toHaveBeenCalledWith({
      except_invitation_id: input.invitation_id,
      organization_id: organization.organization_id,
    }, SYSTEM)
    expect(resend.renewInvitation.execute).toHaveBeenCalledWith({
      ...input,
// turystack:if invite_email || invite_whatsapp
      locale: 'fr',
// turystack:end
    }, SYSTEM)
  })

// turystack:if invite_email || invite_whatsapp
  it('writes to someone with an account in their own language', async () => {
    const resend = resendFirstOwnerInvitation({
      invitee: mockUser({
        locale: 'es',
      }),
    })

    await resend.orchestrator.execute(input, SYSTEM)

    expect(resend.renewInvitation.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        locale: 'es',
      }), SYSTEM,
    )
  })

// turystack:end
  it('refuses while another contact can still become the first owner', async () => {
    const resend = resendFirstOwnerInvitation()

    resend.verifyNoPendingInvitation.execute.mockRejectedValue(
      new iamExceptions.invitationPending(),
    )

    await expect(resend.orchestrator.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.invitationPending,
    )
    expect(resend.renewInvitation.execute).not.toHaveBeenCalled()
  })

  it('refuses once somebody joined the organization', async () => {
    const resend = resendFirstOwnerInvitation({
      memberIds: [
        'usr_00UTbTGAj02vptbQdLyYx7M9',
      ],
    })

    await expect(resend.orchestrator.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.organizationHasOwner,
    )
    expect(resend.renewInvitation.execute).not.toHaveBeenCalled()
  })
})
