import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'

import type { Actor } from '@/support/iam.authority.js'

import { mockUser, type User } from '@/entities/user/index.js'
import { mockUserRole } from '@/entities/user-role/index.js'
import { InviteMemberOrchestrator } from '@/orchestrators/invitation/invite-member/index.js'
import type { CreateInvitationUseCase } from '@/use-cases/invitation/create-invitation/index.js'
import type { GetAssignableRoleUseCase } from '@/use-cases/role/get-assignable-role/index.js'
import type { FindUserUseCase } from '@/use-cases/user/find-user/index.js'
// turystack:if invite_email || invite_whatsapp
import type { GetUserUseCase } from '@/use-cases/user/get-user/index.js'
// turystack:end
import type { FindUserRoleUseCase } from '@/use-cases/user-role/find-user-role/index.js'

const SYSTEM = {
  reader: systemReader(),
}

const role: {
  key: string
  keys: string[]
  name: string
  role_id: PrefixedId<'rol'>
} = {
  key: 'suporte',
  keys: [
    'backoffice:member.read',
  ],
  name: 'Suporte',
  role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
}

const actor: Actor = {
  permissions: [
    'backoffice:member.invite',
    'backoffice:member.read',
  ],
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

const ana = mockUser({
  locale: 'pt-br',
})

const input: Parameters<InviteMemberOrchestrator['execute']>[0] = {
  actor,
  __INVITED_CONTACT__: '__INVITED_VALUE__',
  role_id: role.role_id,
}

function createInvitation(
  people: {
    invitee?: User
    member?: boolean
  } = {},
) {
  const getAssignableRole = {
    execute: vi.fn().mockResolvedValue(role),
  }
  const findUser = {
    execute: vi.fn().mockResolvedValue(people.invitee),
  }
// turystack:if invite_email || invite_whatsapp
  const getUser = {
    execute: vi.fn().mockResolvedValue(ana),
  }
// turystack:end
  const findUserRole = {
    execute: vi.fn().mockResolvedValue(people.member ? mockUserRole() : undefined),
  }
  const issueInvitation = {
    execute: vi.fn().mockResolvedValue({
      __INVITED_CONTACT__: '__INVITED_VALUE__',
    }),
  }

  return {
    createInvitation: new InviteMemberOrchestrator(
      getAssignableRole as unknown as GetAssignableRoleUseCase,
      findUser as unknown as FindUserUseCase,
// turystack:if invite_email || invite_whatsapp
      getUser as unknown as GetUserUseCase,
// turystack:end
      findUserRole as unknown as FindUserRoleUseCase,
      issueInvitation as unknown as CreateInvitationUseCase,
    ),
    findUserRole,
    findUser,
    getAssignableRole,
// turystack:if invite_email || invite_whatsapp
    getUser,
// turystack:end
    issueInvitation,
  }
}

describe('InviteMemberOrchestrator', () => {
  it('invites a new address to the team, in the inviter’s language', async () => {
    const create = createInvitation()

    await expect(create.createInvitation.execute(input, SYSTEM)).resolves.toEqual({
      __INVITED_CONTACT__: '__INVITED_VALUE__',
    })
    expect(create.getAssignableRole.execute).toHaveBeenCalledWith({
      role_id: role.role_id,
    }, SYSTEM)
    expect(create.findUserRole.execute).not.toHaveBeenCalled()
// turystack:if invite_email || invite_whatsapp
    expect(create.getUser.execute).toHaveBeenCalledWith({
      user_id: actor.user_id,
    }, SYSTEM)
// turystack:end
    expect(create.issueInvitation.execute).toHaveBeenCalledWith({
      actor,
      already_member: false,
      __INVITED_CONTACT__: '__INVITED_VALUE__',
// turystack:if invite_email || invite_whatsapp
      locale: 'pt-br',
// turystack:end
      role,
    }, SYSTEM)
  })

  it('tells the issue that the address is already on the team', async () => {
    const create = createInvitation({
      invitee: mockUser({
// turystack:if invite_to_email
        email: 'bia@acme.test',
// turystack:end
      }),
      member: true,
    })

    await create.createInvitation.execute(input, SYSTEM)

    expect(create.findUserRole.execute).toHaveBeenCalledWith({
      audience: 'platform',
      user_id: ana.user_id,
    }, SYSTEM)
    expect(create.issueInvitation.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        already_member: true,
      }), SYSTEM,
    )
  })
// turystack:if invite_to_email && invite_to_phone

  it('refuses a number of someone who already belongs, even with an address of nobody', async () => {
    const create = createInvitation({
      member: true,
    })

    create.findUser.execute.mockImplementation(async ({ identifier }) =>
      identifier === '+5511998877660' ? mockUser() : undefined,
    )
    await create.createInvitation.execute(
      {
        ...input,
        phone: '+5511998877660',
      },
      SYSTEM,
    )

    expect(create.issueInvitation.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        already_member: true,
        phone: '+5511998877660',
      }),
      SYSTEM,
    )
  })
// turystack:end
})
