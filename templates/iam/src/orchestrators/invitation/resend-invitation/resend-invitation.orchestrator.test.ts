import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'

// turystack:if invite_email || invite_whatsapp
import { mockUser, type User } from '@/entities/user/index.js'
// turystack:end
import type { Actor } from '@/support/iam.authority.js'
import { ResendInvitationOrchestrator } from '@/orchestrators/invitation/resend-invitation/index.js'
// turystack:if invite_email || invite_whatsapp
import type { GetInvitationUseCase } from '@/use-cases/invitation/get-invitation/index.js'
// turystack:end
import type { RenewInvitationUseCase } from '@/use-cases/invitation/renew-invitation/index.js'
// turystack:if invite_email || invite_whatsapp
import type { FindUserUseCase } from '@/use-cases/user/find-user/index.js'
import type { GetUserUseCase } from '@/use-cases/user/get-user/index.js'
// turystack:end

const SYSTEM = {
  reader: systemReader(),
}


const actor: Actor = {
  permissions: [
    'console:member.read',
  ],
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

const input: Parameters<ResendInvitationOrchestrator['execute']>[0] = {
  invitation_id: 'ivt_00UTbTTDU02sfpk6uHV95NzM',
  organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
  actor,
}

// turystack:if invite_email || invite_whatsapp
function resendInvitation(invitee?: User) {
  const getInvitation = {
    execute: vi.fn().mockResolvedValue({
      __INVITED_CONTACT__: '__INVITED_VALUE__',
// turystack:if invite_to_email && invite_to_phone
      phone: null,
// turystack:end
    }),
  }
  const findUser = {
    execute: vi.fn().mockResolvedValue(invitee),
  }
  const getUser = {
    execute: vi.fn().mockResolvedValue(
      mockUser({
        locale: 'fr',
      }),
    ),
  }
  const renewInvitation = {
    execute: vi.fn().mockResolvedValue({
      status: 'pending',
    }),
  }

  return {
    findUser,
    getInvitation,
    getUser,
    renewInvitation,
    resendInvitation: new ResendInvitationOrchestrator(
      getInvitation as unknown as GetInvitationUseCase,
      findUser as unknown as FindUserUseCase,
      getUser as unknown as GetUserUseCase,
      renewInvitation as unknown as RenewInvitationUseCase,
    ),
  }
}

// turystack:end
describe('ResendInvitationOrchestrator', () => {
// turystack:if invite_email || invite_whatsapp
  it('renews the invitation in the language of the invitee who has an account', async () => {
    const resend = resendInvitation(
      mockUser({
// turystack:if invite_to_email
        email: 'bia@acme.test',
// turystack:end
        locale: 'pt-br',
      }),
    )

    await expect(resend.resendInvitation.execute(input, SYSTEM)).resolves.toEqual({
      status: 'pending',
    })
    expect(resend.getInvitation.execute).toHaveBeenCalledWith(input, SYSTEM)
    expect(resend.findUser.execute).toHaveBeenCalledWith({
// turystack:if invite_to_phone
      identifier: '__INVITED_VALUE__',
// turystack:else
      email: 'bia@acme.test',
// turystack:end
    }, SYSTEM)
    expect(resend.renewInvitation.execute).toHaveBeenCalledWith({
      ...input,
      locale: 'pt-br',
    }, SYSTEM)
  })

  it('renews it in the language of who invites, unless an account holds the address', async () => {
    const resend = resendInvitation()

    await resend.resendInvitation.execute(input, SYSTEM)

    expect(resend.getUser.execute).toHaveBeenCalledWith({
      user_id: actor.user_id,
    }, SYSTEM)
    expect(resend.renewInvitation.execute).toHaveBeenCalledWith({
      ...input,
      locale: 'fr',
    }, SYSTEM)
  })
// turystack:else
  it('renews the invitation, whose new link goes to who asked for it', async () => {
    const renewed = {
      link: 'http://auth.acme.test/invitation?token=the-token',
    }
    const renewInvitation = {
      execute: vi.fn().mockResolvedValue(renewed),
    }
    const resendInvitation = new ResendInvitationOrchestrator(
      renewInvitation as unknown as RenewInvitationUseCase,
    )

    await expect(resendInvitation.execute(input, SYSTEM)).resolves.toBe(renewed)
    expect(renewInvitation.execute).toHaveBeenCalledWith(input, SYSTEM)
  })
// turystack:end
})
