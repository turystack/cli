import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'

import type { Actor } from '@/support/iam.authority.js'

import { mockMembership } from '@/entities/membership/index.js'
import { mockOrganization } from '@/entities/organization/index.js'
import { mockUser, type User } from '@/entities/user/index.js'
// turystack:if invite_workspace_choice
import { mockWorkspace } from '@/entities/workspace/index.js'
// turystack:end
import { InviteMemberOrchestrator } from '@/orchestrators/invitation/invite-member/index.js'
import type { CreateInvitationUseCase } from '@/use-cases/invitation/create-invitation/index.js'
import type { FindMembershipUseCase } from '@/use-cases/membership/find-membership/index.js'
import type { GetOrganizationUseCase } from '@/use-cases/organization/get-organization/index.js'
import type { GetAssignableRoleUseCase } from '@/use-cases/role/get-assignable-role/index.js'
import type { FindUserUseCase } from '@/use-cases/user/find-user/index.js'
// turystack:if invite_email || invite_whatsapp
import type { GetUserUseCase } from '@/use-cases/user/get-user/index.js'
// turystack:end
// turystack:if invite_workspace_choice
import type { GetWorkspaceUseCase } from '@/use-cases/workspace/get-workspace/index.js'
// turystack:end

const SYSTEM = {
  reader: systemReader(),
}


const organization = mockOrganization()

// turystack:if invite_workspace_choice
const workspace = mockWorkspace()
// turystack:end

const role: {
  key: string
  keys: string[]
  name: string
  organization_id: null
  role_id: PrefixedId<'rol'>
} = {
  key: 'member',
  keys: [
    'console:member.read',
  ],
  name: 'Member',
  organization_id: null,
  role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
}

const actor: Actor = {
  permissions: [
    'console:member.invite',
    'console:member.read',
  ],
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

// turystack:if invite_email || invite_whatsapp
const ana = mockUser({
  locale: 'pt-br',
})

// turystack:end
const input: Parameters<InviteMemberOrchestrator['execute']>[0] = {
  actor,
  __INVITED_CONTACT__: '__INVITED_VALUE__',
  organization_id: organization.organization_id,
  role_id: role.role_id,
}

function createInvitation(
  people: {
    invitee?: User
    member?: boolean
  } = {},
) {
  const getOrganization = {
    execute: vi.fn().mockResolvedValue(organization),
  }
  const getAssignableRole = {
    execute: vi.fn().mockResolvedValue(role),
  }
// turystack:if invite_workspace_choice
  const getWorkspace = {
    execute: vi.fn().mockResolvedValue(workspace),
  }
// turystack:end
  const findUser = {
    execute: vi.fn().mockResolvedValue(people.invitee),
  }
// turystack:if invite_email || invite_whatsapp
  const getUser = {
    execute: vi.fn().mockResolvedValue(ana),
  }
// turystack:end
  const findMembership = {
    execute: vi.fn().mockResolvedValue(people.member ? mockMembership() : undefined),
  }
  const issueInvitation = {
    execute: vi.fn().mockResolvedValue({
      __INVITED_CONTACT__: '__INVITED_VALUE__',
    }),
  }

  return {
    createInvitation: new InviteMemberOrchestrator(
      getOrganization as unknown as GetOrganizationUseCase,
      getAssignableRole as unknown as GetAssignableRoleUseCase,
// turystack:if invite_workspace_choice
      getWorkspace as unknown as GetWorkspaceUseCase,
// turystack:end
      findUser as unknown as FindUserUseCase,
// turystack:if invite_email || invite_whatsapp
      getUser as unknown as GetUserUseCase,
// turystack:end
      findMembership as unknown as FindMembershipUseCase,
      issueInvitation as unknown as CreateInvitationUseCase,
    ),
    findMembership,
    findUser,
    getAssignableRole,
// turystack:if invite_email || invite_whatsapp
    getUser,
// turystack:end
// turystack:if invite_workspace_choice
    getWorkspace,
// turystack:end
    issueInvitation,
  }
}

describe('InviteMemberOrchestrator', () => {
  it('invites a new address to the whole organization, in the inviter’s language', async () => {
    const create = createInvitation()

    await expect(create.createInvitation.execute(input, SYSTEM)).resolves.toEqual({
      __INVITED_CONTACT__: '__INVITED_VALUE__',
    })
    expect(create.getAssignableRole.execute).toHaveBeenCalledWith({
      organization_id: organization.organization_id,
      role_id: role.role_id,
    }, SYSTEM)
// turystack:if invite_workspace_choice
    expect(create.getWorkspace.execute).not.toHaveBeenCalled()
// turystack:end
    expect(create.findMembership.execute).not.toHaveBeenCalled()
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
      organization,
      role,
// turystack:if workspaces
      workspace: null,
// turystack:end
    }, SYSTEM)
  })

// turystack:if invite_workspace_choice
  it('invites into a workspace of the organization', async () => {
    const create = createInvitation({
      invitee: mockUser({
// turystack:if invite_to_email
        email: 'bia@acme.test',
// turystack:end
        locale: 'es',
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7M9',
      }),
    })

    await create.createInvitation.execute({
      ...input,
      workspace_id: workspace.workspace_id,
    }, SYSTEM)

    expect(create.getWorkspace.execute).toHaveBeenCalledWith({
      organization_id: organization.organization_id,
      workspace_id: workspace.workspace_id,
    }, SYSTEM)
    expect(create.findMembership.execute).toHaveBeenCalledWith({
      organization_id: organization.organization_id,
      user_id: 'usr_00UTbTGAj02vptbQdLyYx7M9',
    }, SYSTEM)
    expect(create.issueInvitation.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        already_member: false,
// turystack:if invite_email || invite_whatsapp
        locale: 'es',
// turystack:end
        workspace,
      }), SYSTEM,
    )
  })
// turystack:end

  it('tells the issue that the address is already a member, in the invitee’s language', async () => {
    const create = createInvitation({
      invitee: mockUser({
// turystack:if invite_to_email
        email: 'bia@acme.test',
// turystack:end
        locale: 'es',
      }),
      member: true,
    })

    await create.createInvitation.execute(input, SYSTEM)

    expect(create.issueInvitation.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        already_member: true,
// turystack:if invite_email || invite_whatsapp
        locale: 'es',
// turystack:end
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
