// turystack:file-if company_invite_only
import { Inject, Injectable } from '@nestjs/common'

import { Transactional } from '@turystack/nestjs-database'

import { Organization } from '@/entities/organization/index.js'
import type {
  ResendFirstOwnerInvitationOrchestratorInput,
  ResendFirstOwnerInvitationOrchestratorOptions,
} from '@/orchestrators/invitation/resend-first-owner-invitation/resend-first-owner-invitation.types.js'
import { GetInvitationUseCase } from '@/use-cases/invitation/get-invitation/index.js'
import { RenewInvitationUseCase } from '@/use-cases/invitation/renew-invitation/index.js'
import { VerifyNoPendingInvitationUseCase } from '@/use-cases/invitation/verify-no-pending-invitation/index.js'
import { ListTeamUserIdsUseCase } from '@/use-cases/membership/list-team-user-ids/index.js'
import { GetCustomerOrganizationUseCase } from '@/use-cases/organization/get-customer-organization/index.js'
// turystack:if invite_email || invite_whatsapp
import { FindUserUseCase } from '@/use-cases/user/find-user/index.js'
import { GetUserUseCase } from '@/use-cases/user/get-user/index.js'
// turystack:end

@Injectable()
export class ResendFirstOwnerInvitationOrchestrator {
  constructor(
    @Inject(GetInvitationUseCase)
    private readonly getInvitationUseCase: GetInvitationUseCase,
    @Inject(GetCustomerOrganizationUseCase)
    private readonly getCustomerOrganizationUseCase: GetCustomerOrganizationUseCase,
    @Inject(VerifyNoPendingInvitationUseCase)
    private readonly verifyNoPendingInvitationUseCase: VerifyNoPendingInvitationUseCase,
    @Inject(ListTeamUserIdsUseCase)
    private readonly listTeamUserIdsUseCase: ListTeamUserIdsUseCase,
// turystack:if invite_email || invite_whatsapp
    @Inject(FindUserUseCase)
    private readonly findUserUseCase: FindUserUseCase,
    @Inject(GetUserUseCase)
    private readonly getUserUseCase: GetUserUseCase,
// turystack:end
    @Inject(RenewInvitationUseCase)
    private readonly renewInvitationUseCase: RenewInvitationUseCase,
  ) {}

  @Transactional()
  async execute(
    input: ResendFirstOwnerInvitationOrchestratorInput,
    options: ResendFirstOwnerInvitationOrchestratorOptions,
  ) {
    // The invitation first, as an acceptance holds them, so neither waits for the other.
// turystack:if invite_email || invite_whatsapp
    const invitation = await this.getInvitationUseCase.execute(input, { lock: 'update', reader: options.reader })
// turystack:else
    await this.getInvitationUseCase.execute(input, { lock: 'update', reader: options.reader })
// turystack:end
    const organization = await this.getCustomerOrganizationUseCase.execute({
      organization_id: input.organization_id,
    }, { lock: 'update', reader: options.reader })

    // Read before the team: an invitation accepted meanwhile is found in one of the two.
    await this.verifyNoPendingInvitationUseCase.execute({
      except_invitation_id: input.invitation_id,
      organization_id: organization.organization_id,
    }, { reader: options.reader })

    const memberIds = await this.listTeamUserIdsUseCase.execute({
      organization_id: organization.organization_id,
      permission: null,
    }, { reader: options.reader })
    const hasMembers = memberIds.length > 0

    Organization.checkIfCanInviteFirstOwner(hasMembers)

// turystack:if invite_email || invite_whatsapp
// turystack:if invite_to_email && !invite_to_phone
    const invitee = await this.findUserUseCase.execute({
      email: invitation.email,
    }, { reader: options.reader })
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
    const invitee = await this.findUserUseCase.execute({
      identifier: invitation.phone,
    }, { reader: options.reader })
// turystack:end
// turystack:if invite_to_email && invite_to_phone
    const contact = invitation.email ?? invitation.phone
    const invitee =
      contact === null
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

    return this.renewInvitationUseCase.execute({
      ...input,
// turystack:if invite_email || invite_whatsapp
      locale,
// turystack:end
    }, { reader: options.reader })
  }
}
