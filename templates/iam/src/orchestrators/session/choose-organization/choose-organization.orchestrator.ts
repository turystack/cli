// turystack:file-if company
import { Inject, Injectable } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'

import type { SignInNextAction } from '@/entities/session/index.js'
import type { ChooseOrganizationOrchestratorInput } from '@/orchestrators/session/choose-organization/choose-organization.types.js'
import { GetMembershipScopeUseCase } from '@/use-cases/membership/get-membership-scope/index.js'
import { CompleteAuthorizationUseCase } from '@/use-cases/session/complete-authorization/index.js'
import { GetSignInIdentityUseCase } from '@/use-cases/session/get-sign-in-identity/index.js'

@Injectable()
export class ChooseOrganizationOrchestrator {
  constructor(
    @Inject(GetSignInIdentityUseCase)
    private readonly getSignInIdentityUseCase: GetSignInIdentityUseCase,
    @Inject(GetMembershipScopeUseCase)
    private readonly getMembershipScopeUseCase: GetMembershipScopeUseCase,
    @Inject(CompleteAuthorizationUseCase)
    private readonly completeAuthorizationUseCase: CompleteAuthorizationUseCase,
  ) {}

  async execute(input: ChooseOrganizationOrchestratorInput): Promise<SignInNextAction> {
    // Nobody is signed in yet: the system reads, and the credential is what proves who asks.
    const reader = systemReader()

    const identity = await this.getSignInIdentityUseCase.execute(input)
    const scope = await this.getMembershipScopeUseCase.execute({
      organization_id: input.organization_id,
      organization_kind: identity.organization_kind,
      user_id: identity.user_id,
    }, { reader })

    return this.completeAuthorizationUseCase.execute({
      context: {
        ...identity.context,
        ...scope,
      },
      transaction_id: input.transaction_id,
      user_id: identity.user_id,
    })
  }
}
