// turystack:file-if invite_link
import { Inject, Injectable } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'
import { Transactional } from '@turystack/nestjs-database'

import type { VerifyInvitationOrchestratorInput } from '@/orchestrators/invitation/verify-invitation/verify-invitation.types.js'
import { GetAcceptableInvitationUseCase } from '@/use-cases/invitation/get-acceptable-invitation/index.js'
import { VerifyInvitationUseCase } from '@/use-cases/invitation/verify-invitation/index.js'
import { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'

@Injectable()
export class VerifyInvitationOrchestrator {
  constructor(
    @Inject(GetAcceptableInvitationUseCase)
    private readonly getAcceptableInvitationUseCase: GetAcceptableInvitationUseCase,
    @Inject(ConsumeOtpUseCase)
    private readonly consumeOtpUseCase: ConsumeOtpUseCase,
    @Inject(VerifyInvitationUseCase)
    private readonly verifyInvitationUseCase: VerifyInvitationUseCase,
  ) {}

  @Transactional()
  async execute(input: VerifyInvitationOrchestratorInput) {
    // Nobody is signed in yet: the system reads, and the credential is what proves who asks.
    const reader = systemReader()

    const invitation = await this.getAcceptableInvitationUseCase.execute({
      token: input.token,
    }, { reader })
    const contact = invitation.contactToProve()

    await this.consumeOtpUseCase.execute({
      code: input.code,
      purpose: 'sign_up',
      target: contact,
    }, { reader })

    return this.verifyInvitationUseCase.execute({
      contact,
      invitation_id: invitation.invitation_id,
      token: input.token,
    }, { reader })
  }
}
