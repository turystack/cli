// turystack:file-if company && open_sign_up
import { Inject, Injectable } from '@nestjs/common'

import { Transactional } from '@turystack/nestjs-database'

import { FOUNDER_ROLE_KEY } from '@/entities/role/index.js'
import type { CreateOrganizationOrchestratorInput, CreateOrganizationOrchestratorOptions } from '@/orchestrators/organization/create-organization/create-organization.types.js'
import { CreateMembershipUseCase } from '@/use-cases/membership/create-membership/index.js'
import { CreateOrganizationUseCase } from '@/use-cases/organization/create-organization/index.js'
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
// turystack:if workspaces
import { CreateWorkspaceUseCase } from '@/use-cases/workspace/create-workspace/index.js'
// turystack:end

@Injectable()
export class CreateOrganizationOrchestrator {
  constructor(
    @Inject(CreateOrganizationUseCase)
    private readonly createOrganizationUseCase: CreateOrganizationUseCase,
    @Inject(GetShippedRoleUseCase)
    private readonly getShippedRoleUseCase: GetShippedRoleUseCase,
// turystack:if workspaces
    @Inject(CreateWorkspaceUseCase)
    private readonly createWorkspaceUseCase: CreateWorkspaceUseCase,
// turystack:end
    @Inject(CreateMembershipUseCase)
    private readonly createMembershipUseCase: CreateMembershipUseCase,
  ) {}

  @Transactional()
  async execute(input: CreateOrganizationOrchestratorInput, options: CreateOrganizationOrchestratorOptions) {
    const organizationCreated = await this.createOrganizationUseCase.execute({
      name: input.name,
    }, { reader: options.reader })
    const founder = await this.getShippedRoleUseCase.execute({
      key: FOUNDER_ROLE_KEY,
    }, { reader: options.reader })

// turystack:if workspaces
    await this.createWorkspaceUseCase.execute({
      is_default: true,
      name: organizationCreated.name,
      organization_id: organizationCreated.organization_id,
    }, { reader: options.reader })
// turystack:end
    await this.createMembershipUseCase.execute({
      organization_id: organizationCreated.organization_id,
      role_id: founder.role_id,
      user_id: input.user_id,
    }, { reader: options.reader })

    return {
      current: false,
      name: organizationCreated.name,
      organization_id: organizationCreated.organization_id,
      role: {
        key: founder.key,
        name: founder.name,
        role_id: founder.role_id,
      },
      slug: organizationCreated.slug,
// turystack:if workspaces
      workspace_mode: organizationCreated.workspace_mode,
// turystack:end
    }
  }
}
