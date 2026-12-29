// turystack:file-if invite_link
import { Inject, Injectable } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'

import type { OtpDispatch } from '@/entities/otp/index.js'
import type { SendInvitationCodeOrchestratorInput } from '@/orchestrators/invitation/send-invitation-code/send-invitation-code.types.js'
import { GetAcceptableInvitationUseCase } from '@/use-cases/invitation/get-acceptable-invitation/index.js'
import { CreateOtpUseCase } from '@/use-cases/otp/create-otp/index.js'

// To the contact invited, never to one typed: whoever holds the link learns only its mask.
@Injectable()
export class SendInvitationCodeOrchestrator {
  constructor(
    @Inject(GetAcceptableInvitationUseCase)
    private readonly getAcceptableInvitationUseCase: GetAcceptableInvitationUseCase,
    @Inject(CreateOtpUseCase)
    private readonly createOtpUseCase: CreateOtpUseCase,
  ) {}

  async execute(input: SendInvitationCodeOrchestratorInput): Promise<OtpDispatch> {
    // Nobody is signed in yet: the system reads, and the credential is what proves who asks.
    const reader = systemReader()

    const invitation = await this.getAcceptableInvitationUseCase.execute({
      token: input.token,
    }, { reader })

    return this.createOtpUseCase.execute({
      locale: input.locale,
      purpose: 'sign_up',
      target: invitation.contactToProve(),
      user_id: null,
    }, { reader })
  }
}
