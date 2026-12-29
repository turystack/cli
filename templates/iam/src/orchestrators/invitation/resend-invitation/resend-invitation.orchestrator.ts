import { Inject, Injectable } from '@nestjs/common'

import { Transactional } from '@turystack/nestjs-database'

import type { ResendInvitationOrchestratorInput, ResendInvitationOrchestratorOptions } from '@/orchestrators/invitation/resend-invitation/resend-invitation.types.js'
// turystack:if invite_email || invite_whatsapp
import { GetInvitationUseCase } from '@/use-cases/invitation/get-invitation/index.js'
// turystack:end
import { RenewInvitationUseCase } from '@/use-cases/invitation/renew-invitation/index.js'
// turystack:if invite_email || invite_whatsapp
import { FindUserUseCase } from '@/use-cases/user/find-user/index.js'
import { GetUserUseCase } from '@/use-cases/user/get-user/index.js'
// turystack:end

@Injectable()
export class ResendInvitationOrchestrator {
  constructor(
// turystack:if invite_email || invite_whatsapp
    @Inject(GetInvitationUseCase)
    private readonly getInvitationUseCase: GetInvitationUseCase,
// turystack:end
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
  async execute(input: ResendInvitationOrchestratorInput, options: ResendInvitationOrchestratorOptions) {
// turystack:if invite_email || invite_whatsapp
    const invitation = await this.getInvitationUseCase.execute(input, { reader: options.reader })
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

// turystack:if invite_email || invite_whatsapp
    return this.renewInvitationUseCase.execute({
      ...input,
      locale,
    }, { reader: options.reader })
// turystack:else
    return this.renewInvitationUseCase.execute(input, { reader: options.reader })
// turystack:end
  }
}
