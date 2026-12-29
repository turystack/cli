import { Inject, Injectable } from '@nestjs/common'

import { Transactional } from '@turystack/nestjs-database'

// turystack:if content_inputs
import { referenceOfRoleTexts } from '@/support/role-texts.js'

// turystack:end
import { PLATFORM_ORGANIZATION_SLUG } from '@/entities/organization/index.js'
import { Role } from '@/entities/role/index.js'
import type {
  CreatePlatformScopedRoleOrchestratorInput,
  CreateRoleOrchestratorInput, CreateRoleOrchestratorOptions,
} from '@/orchestrators/role/create-role/create-role.types.js'
import { GetOrganizationUseCase } from '@/use-cases/organization/get-organization/index.js'
import { ListPermissionsByKeysUseCase } from '@/use-cases/permission/list-permissions-by-keys/index.js'
import { CreateRoleUseCase } from '@/use-cases/role/create-role/index.js'
// turystack:if localized_content
import { GetRoleUseCase } from '@/use-cases/role/get-role/index.js'
// turystack:end

@Injectable()
export class CreateRoleOrchestrator {
  constructor(
    @Inject(ListPermissionsByKeysUseCase)
    private readonly listPermissionsByKeysUseCase: ListPermissionsByKeysUseCase,
    @Inject(CreateRoleUseCase)
    private readonly createRoleUseCase: CreateRoleUseCase,
    @Inject(GetOrganizationUseCase)
    private readonly getOrganizationUseCase: GetOrganizationUseCase,
// turystack:if localized_content
    @Inject(GetRoleUseCase)
    private readonly getRoleUseCase: GetRoleUseCase,
// turystack:end
  ) {}

  @Transactional()
  async execute(input: CreateRoleOrchestratorInput, options: CreateRoleOrchestratorOptions) {
// turystack:if localized_content
    const roleCreated = await this.createRole(input, options)

    return this.getRoleUseCase.execute({
        actor: input.actor,
        organization_id: input.kind === undefined ? input.organization_id : undefined,
        role_id: roleCreated.role_id,
      }, { reader: options.reader })
  }

  private async createRole(input: CreateRoleOrchestratorInput, options: CreateRoleOrchestratorOptions) {
// turystack:end
    if (input.kind === undefined) {
      const grants = await this.listPermissionsByKeysUseCase.execute({
        keys: Role.grantedKeys(input.permissions),
      }, { reader: options.reader })

      return this.createRoleUseCase.execute({
        ...input,
// turystack:if content_inputs
        ...referenceOfRoleTexts(input.texts),
// turystack:end
        grants,
      }, { reader: options.reader })
    }

    const grants = await this.listPermissionsByKeysUseCase.execute({
      keys: Role.grantedKeys(input.permissions, input.kind),
    }, { reader: options.reader })

    return this.createRoleUseCase.execute({
      actor: input.actor,
// turystack:if content_inputs
      ...referenceOfRoleTexts(input.texts),
      texts: input.texts,
// turystack:else
      description: input.description,
// turystack:end
      grants,
      kind: input.kind,
// turystack:if !content_inputs
      name: input.name,
// turystack:end
      organization: await this.ownerOf(input, options),
      permissions: input.permissions,
    }, { reader: options.reader })
  }

  private async ownerOf(input: CreatePlatformScopedRoleOrchestratorInput, options: CreateRoleOrchestratorOptions) {
    if (input.kind === 'platform') {
      return this.getOrganizationUseCase.execute({
        slug: PLATFORM_ORGANIZATION_SLUG,
      }, { reader: options.reader })
    }

    if (input.kind === 'organization' && input.organization_id) {
      return this.getOrganizationUseCase.execute({
        organization_id: input.organization_id,
      }, { reader: options.reader })
    }

    return null
  }
}
