// turystack:file-if sign_in_password
import { Inject, Injectable } from '@nestjs/common'

import { Transactional } from '@turystack/nestjs-database'

import type { ChangePasswordOrchestratorInput, ChangePasswordOrchestratorOptions } from '@/orchestrators/user/change-password/change-password.types.js'
import { RevokeSessionsUseCase } from '@/use-cases/session/revoke-sessions/index.js'
import { ChangeUserPasswordUseCase } from '@/use-cases/user/change-user-password/index.js'

@Injectable()
export class ChangePasswordOrchestrator {
  constructor(
    @Inject(ChangeUserPasswordUseCase)
    private readonly changeUserPasswordUseCase: ChangeUserPasswordUseCase,
    @Inject(RevokeSessionsUseCase)
    private readonly revokeSessionsUseCase: RevokeSessionsUseCase,
  ) {}

  @Transactional()
  async execute(input: ChangePasswordOrchestratorInput, options: ChangePasswordOrchestratorOptions): Promise<void> {
    await this.changeUserPasswordUseCase.execute({
      current_password: input.current_password,
      password: input.password,
      user_id: input.user_id,
    }, { reader: options.reader })
    await this.revokeSessionsUseCase.execute({
      keep_session_id: input.session_id,
      reason: 'password_changed',
      user_id: input.user_id,
    }, { reader: options.reader })
  }
}
