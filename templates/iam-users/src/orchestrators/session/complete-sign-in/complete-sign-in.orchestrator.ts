import { Inject, Injectable } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'
import { Transactional } from '@turystack/nestjs-database'

import { CUSTOMER_ROLE_KEY } from '@/entities/role/index.js'
import type { SignInNextAction } from '@/entities/session/index.js'
import { UserRole } from '@/entities/user-role/index.js'
import type { CompleteSignInOrchestratorInput } from '@/orchestrators/session/complete-sign-in/complete-sign-in.types.js'
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
import { CompleteAuthorizationUseCase } from '@/use-cases/session/complete-authorization/index.js'
import { GetSignInClientUseCase } from '@/use-cases/session/get-sign-in-client/index.js'
import { CreateUserRoleUseCase } from '@/use-cases/user-role/create-user-role/index.js'
import { FindUserRoleUseCase } from '@/use-cases/user-role/find-user-role/index.js'

// The end of every way in: the person holds a role for the application, and the authorization completes.
@Injectable()
export class CompleteSignInOrchestrator {
  constructor(
    @Inject(GetSignInClientUseCase)
    private readonly getSignInClientUseCase: GetSignInClientUseCase,
    @Inject(FindUserRoleUseCase)
    private readonly findUserRoleUseCase: FindUserRoleUseCase,
    @Inject(GetShippedRoleUseCase)
    private readonly getShippedRoleUseCase: GetShippedRoleUseCase,
    @Inject(CreateUserRoleUseCase)
    private readonly createUserRoleUseCase: CreateUserRoleUseCase,
    @Inject(CompleteAuthorizationUseCase)
    private readonly completeAuthorizationUseCase: CompleteAuthorizationUseCase,
  ) {}

  @Transactional()
  async execute(input: CompleteSignInOrchestratorInput): Promise<SignInNextAction> {
    // Nobody is signed in yet: the system reads, and the credential is what proves who asks.
    const reader = systemReader()

    const signInClient = await this.getSignInClientUseCase.execute(input)
    const held = await this.findUserRoleUseCase.execute({
      audience: signInClient.role_audience ?? 'customer',
      user_id: input.user_id,
    }, { reader })

    // Someone of the team who enters the customers' application becomes a customer too.
    if (!held) {
      UserRole.checkIfJoinable(signInClient.role_audience)

      const role = await this.getShippedRoleUseCase.execute({
        key: CUSTOMER_ROLE_KEY,
      }, { reader })

      await this.createUserRoleUseCase.execute({
        role,
        user_id: input.user_id,
      }, { reader })
    }

    return this.completeAuthorizationUseCase.execute({
      context: {
        method: input.method,
// turystack:if sign_in_password
        password_changed_at: input.password_changed_at?.toISOString() ?? null,
// turystack:end
      },
      transaction_id: input.transaction_id,
      user_id: input.user_id,
    })
  }
}
