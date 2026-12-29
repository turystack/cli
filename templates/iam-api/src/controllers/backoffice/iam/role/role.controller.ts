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
  actorOf,
  CreateRoleOrchestrator,
  DeleteRoleUseCase,
  GetRoleUseCase,
  ListRolesUseCase,
  PERMISSION,
  type RequestProfile,
  UpdateRoleOrchestrator,
} from '__SCOPE__/iam'

import {
  type CreateRoleBody,
  createRoleBody,
// turystack:if localized_content
  type RoleDetail,
// turystack:else
  type RoleItem,
// turystack:end
  type RoleListResponse,
// turystack:if localized_content
  roleDetail,
// turystack:else
  roleItem,
// turystack:end
  roleListQuery,
  roleListResponse,
  rolePathParameters,
  type UpdateRoleBody,
  updateRoleBody,
} from './role.controller.contract.js'

const listRolesRequest = createRequestSchema({
  query: roleListQuery,
})

const roleRequest = createRequestSchema({
  pathParameters: rolePathParameters,
})

@Controller({
  prefix: 'backoffice',
  tag: 'Role',
})
export class RoleBackofficeController {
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

  @ACL(PERMISSION.backoffice.role.read)
  @Route({
    description: 'Lists the team, standard and exclusive roles.',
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
    @AuthenticatedProfile() profile: RequestProfile,
    @Request(listRolesRequest) request: RequestInput<typeof listRolesRequest>,
  ): Promise<RoleListResponse> {
    return this.listRolesUseCase.execute({
      actor: actorOf(profile),
      query: request.query,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

  @ACL(PERMISSION.backoffice.role.read)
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
    @AuthenticatedProfile() profile: RequestProfile,
    @Request(roleRequest) request: RequestInput<typeof roleRequest>,
// turystack:if localized_content
  ): Promise<RoleDetail> {
// turystack:else
  ): Promise<RoleItem> {
// turystack:end
    return this.getRoleUseCase.execute({
      actor: actorOf(profile),
      role_id: request.pathParameters.role_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

  @ACL(PERMISSION.backoffice.role.create)
  @Route({
    description: 'Creates a team, standard or exclusive role.',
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
    @AuthenticatedProfile() profile: RequestProfile,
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
// turystack:end
      kind: body.kind,
// turystack:if !content_inputs
      name: body.name,
// turystack:end
      organization_id: body.organization_id,
      permissions: body.permissions,
// turystack:if content_inputs
      texts: body.texts,
// turystack:end
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

  @ACL(PERMISSION.backoffice.role.update)
  @Route({
    description: 'Updates a role the product does not ship.',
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
    @AuthenticatedProfile() profile: RequestProfile,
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
      permissions: body.permissions,
// turystack:if content_inputs
      texts: body.texts,
// turystack:end
      role_id: request.pathParameters.role_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

  @ACL(PERMISSION.backoffice.role.delete)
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
    @AuthenticatedProfile() profile: RequestProfile,
    @Request(roleRequest) request: RequestInput<typeof roleRequest>,
  ): Promise<void> {
    await this.deleteRoleUseCase.execute({
      actor: actorOf(profile),
      role_id: request.pathParameters.role_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }
}
