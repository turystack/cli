// turystack:file-if workspaces
import { Body, Inject } from '@nestjs/common'

import {
  ACL,
  AuthenticatedProfile,
} from '@turystack/nestjs-access'
import {
  Controller,
  createRequestSchema,
  Request,
  type RequestInput,
  Route,
} from '@turystack/nestjs-server'
import { ContextService, readerFromContext } from '@turystack/nestjs-context'

import {
  acrossWorkspaces,
  actorOf,
  CreateRoleOrchestrator,
  DeleteRoleUseCase,
  GetRoleUseCase,
  ListRolesUseCase,
  type OrganizationRequestProfile,
  PERMISSION,
  UpdateRoleOrchestrator,
} from '__SCOPE__/iam'
// turystack:if localized_content
import { type CreateRoleBody, type RoleDetail, type RoleListResponse, type UpdateRoleBody, createRoleBody, roleDetail, roleListQuery, roleListResponse, rolePathParameters, updateRoleBody } from './role.controller.contract.js'
// turystack:else
import { type CreateRoleBody, type RoleItem, type RoleListResponse, type UpdateRoleBody, createRoleBody, roleItem, roleListQuery, roleListResponse, rolePathParameters, updateRoleBody } from './role.controller.contract.js'
// turystack:end

const listRolesRequest = createRequestSchema({
  query: roleListQuery,
})

const roleRequest = createRequestSchema({
  pathParameters: rolePathParameters,
})

@Controller({
  prefix: 'console',
  tag: 'Role',
})
export class RoleConsoleController {
  constructor(
    @Inject(ContextService)
    private readonly contextService: ContextService,
    @Inject(ListRolesUseCase)
    private readonly listRolesUseCase: ListRolesUseCase,
    @Inject(GetRoleUseCase)
    private readonly getRoleUseCase: GetRoleUseCase,
    @Inject(CreateRoleOrchestrator)
    private readonly createRoleOrchestrator: CreateRoleOrchestrator,
    @Inject(UpdateRoleOrchestrator)
    private readonly updateRoleOrchestrator: UpdateRoleOrchestrator,
    @Inject(DeleteRoleUseCase)
    private readonly deleteRoleUseCase: DeleteRoleUseCase,
  ) {}

  @ACL(PERMISSION.console.role.read, { requireOrganization: true })
  @Route({
    description: 'Lists the roles a member may hold.',
    method: 'GET',
    parameters: {
      query: roleListQuery,
    },
    path: 'roles',
    responses: {
      200: roleListResponse,
    },
    summary: 'List Roles',
  })
  async list(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Request(listRolesRequest) request: RequestInput<typeof listRolesRequest>,
  ): Promise<RoleListResponse> {
    return this.listRolesUseCase.execute({
      actor: actorOf(profile),
      organization_id: profile.organization_id,
      query: request.query,
    }, {
      reader: acrossWorkspaces(readerFromContext(this.contextService.get(), 'team')),
    })
  }

  @ACL(PERMISSION.console.role.read, { requireOrganization: true })
  @Route({
    description: 'One role, with the keys it grants.',
    method: 'GET',
    parameters: {
      pathParameters: rolePathParameters,
    },
    path: 'roles/:role_id',
    responses: {
// turystack:if localized_content
      200: roleDetail,
// turystack:else
      200: roleItem,
// turystack:end
    },
    summary: 'Get Role',
  })
  async read(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Request(roleRequest) request: RequestInput<typeof roleRequest>,
// turystack:if localized_content
  ): Promise<RoleDetail> {
// turystack:else
  ): Promise<RoleItem> {
// turystack:end
    return this.getRoleUseCase.execute({
      actor: actorOf(profile),
      organization_id: profile.organization_id,
      role_id: request.pathParameters.role_id,
    }, {
      reader: acrossWorkspaces(readerFromContext(this.contextService.get(), 'team')),
    })
  }

  @ACL(PERMISSION.console.role.create, { organizationWide: true, requireOrganization: true })
  @Route({
    description: 'Creates a role with console keys.',
    method: 'POST',
    parameters: {
      body: createRoleBody,
    },
    path: 'roles',
    responses: {
// turystack:if localized_content
      201: roleDetail,
// turystack:else
      201: roleItem,
// turystack:end
    },
    summary: 'Create Role',
  })
  async create(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Body() body: CreateRoleBody,
// turystack:if localized_content
  ): Promise<RoleDetail> {
// turystack:else
  ): Promise<RoleItem> {
// turystack:end
    return this.createRoleOrchestrator.execute({
      actor: actorOf(profile),
// turystack:if !content_inputs
      description: body.description,
      name: body.name,
// turystack:end
      organization_id: profile.organization_id,
      permissions: body.permissions,
// turystack:if content_inputs
      texts: body.texts,
// turystack:end
    }, {
      reader: acrossWorkspaces(readerFromContext(this.contextService.get(), 'team')),
    })
  }

  @ACL(PERMISSION.console.role.update, { organizationWide: true, requireOrganization: true })
  @Route({
    description: 'Updates a role.',
    method: 'PATCH',
    parameters: {
      body: updateRoleBody,
      pathParameters: rolePathParameters,
    },
    path: 'roles/:role_id',
    responses: {
// turystack:if localized_content
      200: roleDetail,
// turystack:else
      200: roleItem,
// turystack:end
    },
    summary: 'Update Role',
  })
  async update(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Request(roleRequest) request: RequestInput<typeof roleRequest>,
    @Body() body: UpdateRoleBody,
// turystack:if localized_content
  ): Promise<RoleDetail> {
// turystack:else
  ): Promise<RoleItem> {
// turystack:end
    return this.updateRoleOrchestrator.execute({
      actor: actorOf(profile),
// turystack:if !content_inputs
      description: body.description,
      name: body.name,
// turystack:end
      organization_id: profile.organization_id,
      permissions: body.permissions,
// turystack:if content_inputs
      texts: body.texts,
// turystack:end
      role_id: request.pathParameters.role_id,
    }, {
      reader: acrossWorkspaces(readerFromContext(this.contextService.get(), 'team')),
    })
  }

  @ACL(PERMISSION.console.role.delete, { organizationWide: true, requireOrganization: true })
  @Route({
    description: 'Deletes a role nobody holds or is offered.',
    method: 'DELETE',
    parameters: {
      pathParameters: rolePathParameters,
    },
    path: 'roles/:role_id',
    responses: {
      204: {
        description: 'Role deleted.',
      },
    },
    summary: 'Delete Role',
  })
  async remove(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Request(roleRequest) request: RequestInput<typeof roleRequest>,
  ): Promise<void> {
    await this.deleteRoleUseCase.execute({
      actor: actorOf(profile),
      organization_id: profile.organization_id,
      role_id: request.pathParameters.role_id,
    }, {
      reader: acrossWorkspaces(readerFromContext(this.contextService.get(), 'team')),
    })
  }
}
