// turystack:file-if company
import { Inject, Injectable } from '@nestjs/common'

import { Transactional } from '@turystack/nestjs-database'

import type { ChangeMemberRoleOrchestratorInput, ChangeMemberRoleOrchestratorOptions } from '@/orchestrators/membership/change-member-role/change-member-role.types.js'
import { ChangeMembershipRoleUseCase } from '@/use-cases/membership/change-membership-role/index.js'
import { GetAssignableRoleUseCase } from '@/use-cases/role/get-assignable-role/index.js'

@Injectable()
export class ChangeMemberRoleOrchestrator {
  constructor(
    @Inject(GetAssignableRoleUseCase)
    private readonly getAssignableRoleUseCase: GetAssignableRoleUseCase,
    @Inject(ChangeMembershipRoleUseCase)
    private readonly changeMembershipRoleUseCase: ChangeMembershipRoleUseCase,
  ) {}

  @Transactional()
  async execute(input: ChangeMemberRoleOrchestratorInput, options: ChangeMemberRoleOrchestratorOptions) {
    const role = await this.getAssignableRoleUseCase.execute({
      organization_id: input.organization_id,
      role_id: input.role_id,
    }, { reader: options.reader })

    return this.changeMembershipRoleUseCase.execute({
      actor: input.actor,
      membership_id: input.membership_id,
      organization_id: input.organization_id,
      role,
    }, { reader: options.reader })
  }
}
