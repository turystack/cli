import { Inject, Injectable } from '@nestjs/common'

import { Transactional } from '@turystack/nestjs-database'

import type { ChangeMemberRoleOrchestratorInput, ChangeMemberRoleOrchestratorOptions } from '@/orchestrators/user-role/change-member-role/change-member-role.types.js'
import { ChangeUserRoleUseCase } from '@/use-cases/user-role/change-user-role/index.js'
import { GetAssignableRoleUseCase } from '@/use-cases/role/get-assignable-role/index.js'

@Injectable()
export class ChangeMemberRoleOrchestrator {
  constructor(
    @Inject(GetAssignableRoleUseCase)
    private readonly getAssignableRoleUseCase: GetAssignableRoleUseCase,
    @Inject(ChangeUserRoleUseCase)
    private readonly changeUserRoleUseCase: ChangeUserRoleUseCase,
  ) {}

  @Transactional()
  async execute(input: ChangeMemberRoleOrchestratorInput, options: ChangeMemberRoleOrchestratorOptions) {
    const role = await this.getAssignableRoleUseCase.execute({
      role_id: input.role_id,
    }, { reader: options.reader })

    return this.changeUserRoleUseCase.execute({
      actor: input.actor,
      user_role_id: input.user_role_id,
      role,
    }, { reader: options.reader })
  }
}
