import { Inject, Injectable } from '@nestjs/common'

import { Transactional } from '@turystack/nestjs-database'

// turystack:if content_inputs
import { referenceOfRoleTexts } from '@/support/role-texts.js'

// turystack:end
import { Role } from '@/entities/role/index.js'
import type { UpdateRoleOrchestratorInput, UpdateRoleOrchestratorOptions } from '@/orchestrators/role/update-role/update-role.types.js'
import { ListPermissionsByKeysUseCase } from '@/use-cases/permission/list-permissions-by-keys/index.js'
import { GetRoleUseCase } from '@/use-cases/role/get-role/index.js'
import { UpdateRoleUseCase } from '@/use-cases/role/update-role/index.js'

@Injectable()
export class UpdateRoleOrchestrator {
  constructor(
    @Inject(ListPermissionsByKeysUseCase)
    private readonly listPermissionsByKeysUseCase: ListPermissionsByKeysUseCase,
    @Inject(UpdateRoleUseCase)
    private readonly updateRoleUseCase: UpdateRoleUseCase,
    @Inject(GetRoleUseCase)
    private readonly getRoleUseCase: GetRoleUseCase,
  ) {}

  @Transactional()
  async execute(input: UpdateRoleOrchestratorInput, options: UpdateRoleOrchestratorOptions) {
// turystack:if localized_content
    await this.updateRole(input, options)

    return this.getRoleUseCase.execute({
        actor: input.actor,
        organization_id: input.organization_id,
        role_id: input.role_id,
      }, { reader: options.reader })
  }

  private async updateRole(input: UpdateRoleOrchestratorInput, options: UpdateRoleOrchestratorOptions) {
// turystack:end
    const permissions = input.permissions
    const kind =
      permissions === undefined || input.organization_id !== undefined
        ? 'organization'
        : (
            await this.getRoleUseCase.execute({
              actor: input.actor,
              role_id: input.role_id,
            }, { reader: options.reader })
          ).kind
    const grants =
      permissions === undefined
        ? undefined
        : await this.listPermissionsByKeysUseCase.execute({
            keys: Role.grantedKeys(permissions, kind),
          }, { reader: options.reader })

    return this.updateRoleUseCase.execute({
      ...input,
// turystack:if content_inputs
      ...(input.texts && referenceOfRoleTexts(input.texts)),
// turystack:end
      grants,
    }, { reader: options.reader })
  }
}
