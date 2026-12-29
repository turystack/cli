import { Inject, Injectable } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'
import { Transactional } from '@turystack/nestjs-database'
// turystack:if sign_in_password
import { omit } from '@turystack/utils'
// turystack:end

import type { CreateProvedSessionOrchestratorInput } from '@/orchestrators/session/create-proved-session/create-proved-session.types.js'
import { CreateSessionUseCase } from '@/use-cases/session/create-session/index.js'
import { VerifyUserProofUseCase } from '@/use-cases/user/verify-user-proof/index.js'

// The last step of a sign-in: the session opens only while the proof it comes from stands.
@Injectable()
export class CreateProvedSessionOrchestrator {
  constructor(
    @Inject(VerifyUserProofUseCase)
    private readonly verifyUserProofUseCase: VerifyUserProofUseCase,
    @Inject(CreateSessionUseCase)
    private readonly createSessionUseCase: CreateSessionUseCase,
  ) {}

  @Transactional()
  async execute(input: CreateProvedSessionOrchestratorInput) {
    // Nobody is signed in yet: the system reads, and the credential is what proves who asks.
    const reader = systemReader()
// turystack:if sign_in_password
    const session = omit(input, ['password_changed_at'])
// turystack:end

    await this.verifyUserProofUseCase.execute({
// turystack:if sign_in_password
      password_changed_at: input.password_changed_at,
// turystack:end
      user_id: input.user_id,
    }, { reader })

// turystack:if sign_in_password
    return this.createSessionUseCase.execute(session, { reader })
// turystack:else
    return this.createSessionUseCase.execute(input, { reader })
// turystack:end
  }
}
