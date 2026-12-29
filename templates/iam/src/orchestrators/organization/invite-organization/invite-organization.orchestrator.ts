// turystack:file-if company_invite_only
import { Inject, Injectable } from '@nestjs/common'

import { Transactional } from '@turystack/nestjs-database'

import { FOUNDER_PERMISSION_KEYS, FOUNDER_ROLE_KEY } from '@/entities/role/index.js'
import type { InviteOrganizationOrchestratorInput, InviteOrganizationOrchestratorOptions } from '@/orchestrators/organization/invite-organization/invite-organization.types.js'
import { CreateInvitationUseCase } from '@/use-cases/invitation/create-invitation/index.js'
import { CreateOrganizationUseCase } from '@/use-cases/organization/create-organization/index.js'
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
// turystack:if invite_email || invite_whatsapp
import { FindUserUseCase } from '@/use-cases/user/find-user/index.js'
import { GetUserUseCase } from '@/use-cases/user/get-user/index.js'
// turystack:end
// turystack:if workspaces
import { CreateWorkspaceUseCase } from '@/use-cases/workspace/create-workspace/index.js'
// turystack:end

@Injectable()
export class InviteOrganizationOrchestrator {
  constructor(
    @Inject(CreateOrganizationUseCase)
    private readonly createOrganizationUseCase: CreateOrganizationUseCase,
// turystack:if workspaces
    @Inject(CreateWorkspaceUseCase)
    private readonly createWorkspaceUseCase: CreateWorkspaceUseCase,
// turystack:end
    @Inject(GetShippedRoleUseCase)
    private readonly getShippedRoleUseCase: GetShippedRoleUseCase,
// turystack:if invite_email || invite_whatsapp
    @Inject(FindUserUseCase)
    private readonly findUserUseCase: FindUserUseCase,
    @Inject(GetUserUseCase)
    private readonly getUserUseCase: GetUserUseCase,
// turystack:end
    @Inject(CreateInvitationUseCase)
    private readonly createInvitationUseCase: CreateInvitationUseCase,
  ) {}

  @Transactional()
  async execute(input: InviteOrganizationOrchestratorInput, options: InviteOrganizationOrchestratorOptions) {
    const organizationCreated = await this.createOrganizationUseCase.execute({
      name: input.name,
    }, { reader: options.reader })

// turystack:if workspaces
    await this.createWorkspaceUseCase.execute({
      is_default: true,
      name: organizationCreated.name,
      organization_id: organizationCreated.organization_id,
    }, { reader: options.reader })

// turystack:end
    const founder = await this.getShippedRoleUseCase.execute({
      key: FOUNDER_ROLE_KEY,
    }, { reader: options.reader })
// turystack:if invite_email || invite_whatsapp
// turystack:if invite_to_email && !invite_to_phone
    const invitee = await this.findUserUseCase.execute({
      email: input.email,
    }, { reader: options.reader })
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
    const invitee = await this.findUserUseCase.execute({
      identifier: input.phone,
    }, { reader: options.reader })
// turystack:end
// turystack:if invite_to_email && invite_to_phone
    const contact = input.email ?? input.phone
    const invitee =
      contact === undefined
        ? undefined
        : await this.findUserUseCase.execute({
            identifier: contact,
          }, { reader: options.reader })
// turystack:end
    // Someone with no account yet reads it in the language of who invites.
    const { locale } =
      invitee ??
      (await this.getUserUseCase.execute({
        user_id: input.actor.user_id,
      }, { reader: options.reader }))
// turystack:end

    const invitationCreated = await this.createInvitationUseCase.execute({
      actor: input.actor,
      already_member: false,
// turystack:if invite_to_email
      email: input.email,
// turystack:end
// turystack:if invite_email || invite_whatsapp
      locale,
// turystack:end
      organization: organizationCreated,
// turystack:if invite_to_phone
      phone: input.phone,
// turystack:end
      role: {
        key: founder.key,
        keys: FOUNDER_PERMISSION_KEYS,
        name: founder.name,
        role_id: founder.role_id,
      },
// turystack:if workspaces
      workspace: null,
// turystack:end
    }, { reader: options.reader })

    return {
      ...organizationCreated.describe(),
      invitation: invitationCreated,
    }
  }
}
