import { Inject, Injectable } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'

import type { SignInNextAction } from '@/entities/session/index.js'
import type { CompleteSignInOrchestratorInput } from '@/orchestrators/session/complete-sign-in/complete-sign-in.types.js'
import { GetSignInScopeUseCase } from '@/use-cases/membership/get-sign-in-scope/index.js'
import { CompleteAuthorizationUseCase } from '@/use-cases/session/complete-authorization/index.js'
import { GetSignInClientUseCase } from '@/use-cases/session/get-sign-in-client/index.js'

// The end of every way in: one organization, or none, completes the
// authorization with that scope; several send the browser to choose first.
@Injectable()
export class CompleteSignInOrchestrator {
  constructor(
    @Inject(GetSignInClientUseCase)
    private readonly getSignInClientUseCase: GetSignInClientUseCase,
    @Inject(GetSignInScopeUseCase)
    private readonly getSignInScopeUseCase: GetSignInScopeUseCase,
    @Inject(CompleteAuthorizationUseCase)
    private readonly completeAuthorizationUseCase: CompleteAuthorizationUseCase,
  ) {}

  async execute(input: CompleteSignInOrchestratorInput): Promise<SignInNextAction> {
    // Nobody is signed in yet: the system reads, and the credential is what proves who asks.
    const reader = systemReader()

    const client = await this.getSignInClientUseCase.execute(input)
    const scope = await this.getSignInScopeUseCase.execute({
      organization_kind: client.organization_kind,
      user_id: input.user_id,
    }, { reader })

    const proof = {
      method: input.method,
// turystack:if sign_in_password
      password_changed_at: input.password_changed_at?.toISOString() ?? null,
// turystack:end
    }

    return this.completeAuthorizationUseCase.execute({
      choose: scope.choose,
      context: scope.choose
        ? proof
        : {
            ...proof,
            organization_id: scope.organization_id,
// turystack:if workspaces
            workspace_id: scope.workspace_id,
// turystack:end
          },
      transaction_id: input.transaction_id,
      user_id: input.user_id,
    })
  }
}
