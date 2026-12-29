import { Inject, Injectable } from '@nestjs/common'

import { Transactional } from '@turystack/nestjs-database'

// turystack:if invite_to_email && invite_to_phone
import type { Organization } from '@/entities/organization/index.js'
import type { User } from '@/entities/user/index.js'
// turystack:end
import type { InviteMemberOrchestratorInput, InviteMemberOrchestratorOptions } from '@/orchestrators/invitation/invite-member/invite-member.types.js'
import { CreateInvitationUseCase } from '@/use-cases/invitation/create-invitation/index.js'
import { FindMembershipUseCase } from '@/use-cases/membership/find-membership/index.js'
import { GetOrganizationUseCase } from '@/use-cases/organization/get-organization/index.js'
import { GetAssignableRoleUseCase } from '@/use-cases/role/get-assignable-role/index.js'
import { FindUserUseCase } from '@/use-cases/user/find-user/index.js'
// turystack:if invite_email || invite_whatsapp
import { GetUserUseCase } from '@/use-cases/user/get-user/index.js'
// turystack:end
// turystack:if invite_workspace_choice
import { GetWorkspaceUseCase } from '@/use-cases/workspace/get-workspace/index.js'
// turystack:end

@Injectable()
export class InviteMemberOrchestrator {
  constructor(
    @Inject(GetOrganizationUseCase)
    private readonly getOrganizationUseCase: GetOrganizationUseCase,
    @Inject(GetAssignableRoleUseCase)
    private readonly getAssignableRoleUseCase: GetAssignableRoleUseCase,
// turystack:if invite_workspace_choice
    @Inject(GetWorkspaceUseCase)
    private readonly getWorkspaceUseCase: GetWorkspaceUseCase,
// turystack:end
    @Inject(FindUserUseCase)
    private readonly findUserUseCase: FindUserUseCase,
// turystack:if invite_email || invite_whatsapp
    @Inject(GetUserUseCase)
    private readonly getUserUseCase: GetUserUseCase,
// turystack:end
    @Inject(FindMembershipUseCase)
    private readonly findMembershipUseCase: FindMembershipUseCase,
    @Inject(CreateInvitationUseCase)
    private readonly createInvitationUseCase: CreateInvitationUseCase,
  ) {}

  @Transactional()
  async execute(input: InviteMemberOrchestratorInput, options: InviteMemberOrchestratorOptions) {
    const organization = await this.getOrganizationUseCase.execute({
      organization_id: input.organization_id,
    }, { reader: options.reader })
    const role = await this.getAssignableRoleUseCase.execute({
      organization_id: organization.organization_id,
      role_id: input.role_id,
    }, { reader: options.reader })
// turystack:if invite_workspace_choice
    const workspaceId = input.workspace_id ?? null
    const workspace =
      workspaceId === null
        ? null
        : await this.getWorkspaceUseCase.execute({
            organization_id: organization.organization_id,
            workspace_id: workspaceId,
          }, { reader: options.reader })
// turystack:end
// turystack:if invite_to_email && !invite_to_phone
    const invitee = await this.findUserUseCase.execute({
      email: input.email,
    }, { reader: options.reader })
    const membership = invitee
      ? await this.findMembershipUseCase.execute({
          organization_id: organization.organization_id,
          user_id: invitee.user_id,
        }, { reader: options.reader })
      : undefined
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
    const invitee = await this.findUserUseCase.execute({
      identifier: input.phone,
    }, { reader: options.reader })
    const membership = invitee
      ? await this.findMembershipUseCase.execute({
          organization_id: organization.organization_id,
          user_id: invitee.user_id,
        }, { reader: options.reader })
      : undefined
// turystack:end
// turystack:if invite_to_email && invite_to_phone
    // An address and a number may be of two accounts: neither may already belong.
    const emailHolder = await this.holderOf(input.email, options.reader)
    const phoneHolder = await this.holderOf(input.phone, options.reader)
    const emailHolderBelongs = await this.belongs(emailHolder, organization.organization_id, options.reader)
    const phoneHolderBelongs = await this.belongs(phoneHolder, organization.organization_id, options.reader)
    const invitee = emailHolder ?? phoneHolder
// turystack:end
// turystack:if invite_email || invite_whatsapp
    // Someone with no account yet reads it in the language of who invites.
    const { locale } =
      invitee ??
      (await this.getUserUseCase.execute({
        user_id: input.actor.user_id,
      }, { reader: options.reader }))
// turystack:end

    return this.createInvitationUseCase.execute({
      actor: input.actor,
// turystack:if invite_to_email && invite_to_phone
      already_member: emailHolderBelongs || phoneHolderBelongs,
// turystack:else
      already_member: membership !== undefined,
// turystack:end
// turystack:if invite_to_email
      email: input.email,
// turystack:end
// turystack:if invite_email || invite_whatsapp
      locale,
// turystack:end
      organization,
// turystack:if invite_to_phone
      phone: input.phone,
// turystack:end
      role,
// turystack:if invite_workspace_choice
      workspace,
// turystack:end
// turystack:if workspaces && !invite_workspace_choice
      workspace: null,
// turystack:end
    }, { reader: options.reader })
  }
// turystack:if invite_to_email && invite_to_phone

  private async holderOf(
    contact: string | undefined,
    reader: InviteMemberOrchestratorOptions['reader'],
  ): Promise<User | undefined> {
    return contact === undefined
      ? undefined
      : this.findUserUseCase.execute({
          identifier: contact,
        }, { reader })
  }

  private async belongs(
    holder: User | undefined,
    organizationId: Organization['organization_id'],
    reader: InviteMemberOrchestratorOptions['reader'],
  ): Promise<boolean> {
    const membership = holder
      ? await this.findMembershipUseCase.execute({
          organization_id: organizationId,
          user_id: holder.user_id,
        }, { reader })
      : undefined

    return membership !== undefined
  }
// turystack:end
}
