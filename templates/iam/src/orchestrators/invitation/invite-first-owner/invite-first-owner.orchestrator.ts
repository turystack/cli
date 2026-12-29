// turystack:file-if company_invite_only
import { Inject, Injectable } from '@nestjs/common'

import { Transactional } from '@turystack/nestjs-database'

import { Organization } from '@/entities/organization/index.js'
import { FOUNDER_PERMISSION_KEYS, FOUNDER_ROLE_KEY } from '@/entities/role/index.js'
import type { InviteFirstOwnerOrchestratorInput, InviteFirstOwnerOrchestratorOptions } from '@/orchestrators/invitation/invite-first-owner/invite-first-owner.types.js'
import { CreateInvitationUseCase } from '@/use-cases/invitation/create-invitation/index.js'
import { VerifyNoPendingInvitationUseCase } from '@/use-cases/invitation/verify-no-pending-invitation/index.js'
import { ListTeamUserIdsUseCase } from '@/use-cases/membership/list-team-user-ids/index.js'
import { GetCustomerOrganizationUseCase } from '@/use-cases/organization/get-customer-organization/index.js'
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
// turystack:if invite_email || invite_whatsapp
import { FindUserUseCase } from '@/use-cases/user/find-user/index.js'
import { GetUserUseCase } from '@/use-cases/user/get-user/index.js'
// turystack:end

@Injectable()
export class InviteFirstOwnerOrchestrator {
  constructor(
    @Inject(GetCustomerOrganizationUseCase)
    private readonly getCustomerOrganizationUseCase: GetCustomerOrganizationUseCase,
    @Inject(ListTeamUserIdsUseCase)
    private readonly listTeamUserIdsUseCase: ListTeamUserIdsUseCase,
    @Inject(VerifyNoPendingInvitationUseCase)
    private readonly verifyNoPendingInvitationUseCase: VerifyNoPendingInvitationUseCase,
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
  async execute(input: InviteFirstOwnerOrchestratorInput, options: InviteFirstOwnerOrchestratorOptions) {
    // Held until the end: two people inviting at once would each find nobody invited.
    const organization = await this.getCustomerOrganizationUseCase.execute({
      organization_id: input.organization_id,
    }, { lock: 'update', reader: options.reader })

    // Read before the team: an invitation accepted meanwhile is found in one of the two.
    await this.verifyNoPendingInvitationUseCase.execute({
      organization_id: organization.organization_id,
    }, { reader: options.reader })

    const memberIds = await this.listTeamUserIdsUseCase.execute({
      organization_id: organization.organization_id,
      permission: null,
    }, { reader: options.reader })
    const hasMembers = memberIds.length > 0

    Organization.checkIfCanInviteFirstOwner(hasMembers)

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

    return this.createInvitationUseCase.execute({
      actor: input.actor,
      already_member: false,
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
  }
}
