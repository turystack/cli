import { Inject, Injectable } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'
import { Transactional } from '@turystack/nestjs-database'

import type { User } from '@/entities/user/index.js'
import type {
  DeleteUserOrchestratorInput,
  DeleteUserOrchestratorOptions,
} from '@/orchestrators/user/delete-user/delete-user.types.js'
// turystack:if company
import { DeleteUserMembershipsUseCase } from '@/use-cases/membership/delete-user-memberships/index.js'
// turystack:end
import { RevokeSessionsUseCase } from '@/use-cases/session/revoke-sessions/index.js'
import { DeleteUserUseCase } from '@/use-cases/user/delete-user/index.js'
// turystack:if !company
import { DeleteUserRolesUseCase } from '@/use-cases/user-role/delete-user-roles/index.js'
// turystack:end

@Injectable()
export class DeleteUserOrchestrator {
  constructor(
// turystack:if company
    @Inject(DeleteUserMembershipsUseCase)
    private readonly deleteUserMembershipsUseCase: DeleteUserMembershipsUseCase,
// turystack:else
    @Inject(DeleteUserRolesUseCase)
    private readonly deleteUserRolesUseCase: DeleteUserRolesUseCase,
// turystack:end
    @Inject(DeleteUserUseCase)
    private readonly deleteUserUseCase: DeleteUserUseCase,
    @Inject(RevokeSessionsUseCase)
    private readonly revokeSessionsUseCase: RevokeSessionsUseCase,
  ) {}

  @Transactional()
  async execute(
    input: DeleteUserOrchestratorInput,
    options: DeleteUserOrchestratorOptions,
  ): Promise<User> {
    // The person reads only their own place: who else holds it is the system's to count.
// turystack:if company
    await this.deleteUserMembershipsUseCase.execute(input, { reader: systemReader() })
// turystack:else
    await this.deleteUserRolesUseCase.execute(input, { reader: systemReader() })
// turystack:end

    const userDeleted = await this.deleteUserUseCase.execute(input, {
      reader: options.reader,
    })

    await this.revokeSessionsUseCase.execute({
      reason: 'account_deleted',
      user_id: userDeleted.user_id,
    }, { reader: options.reader })

    return userDeleted
  }
}
