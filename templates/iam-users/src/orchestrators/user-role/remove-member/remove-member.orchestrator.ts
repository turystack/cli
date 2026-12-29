import { Inject, Injectable } from '@nestjs/common'

import { Transactional } from '@turystack/nestjs-database'

import { TEAM_CLIENT, type UserRole } from '@/entities/user-role/index.js'
import type { RemoveMemberOrchestratorInput, RemoveMemberOrchestratorOptions } from '@/orchestrators/user-role/remove-member/remove-member.types.js'
import { DeleteUserRoleUseCase } from '@/use-cases/user-role/delete-user-role/index.js'
import { RevokeSessionsUseCase } from '@/use-cases/session/revoke-sessions/index.js'

// Who leaves is signed out of the team's application alone, in the same transaction.
@Injectable()
export class RemoveMemberOrchestrator {
  constructor(
    @Inject(DeleteUserRoleUseCase)
    private readonly deleteUserRoleUseCase: DeleteUserRoleUseCase,
    @Inject(RevokeSessionsUseCase)
    private readonly revokeSessionsUseCase: RevokeSessionsUseCase,
  ) {}

  @Transactional()
  async execute(input: RemoveMemberOrchestratorInput, options: RemoveMemberOrchestratorOptions): Promise<UserRole> {
    const userRoleDeleted = await this.deleteUserRoleUseCase.execute(input, { reader: options.reader })

    await this.revokeSessionsUseCase.execute({
      client: TEAM_CLIENT,
      reason: 'signed_out_elsewhere',
      user_id: userRoleDeleted.user_id,
    }, { reader: options.reader })

    return userRoleDeleted
  }
}
