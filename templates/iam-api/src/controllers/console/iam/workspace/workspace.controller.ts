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
  CreateWorkspaceUseCase,
  DeleteWorkspaceOrchestrator,
  GetWorkspaceImpactUseCase,
  GetWorkspaceUseCase,
  ListWorkspacesUseCase,
  type OrganizationRequestProfile,
  PERMISSION,
  UpdateWorkspaceUseCase,
} from '__SCOPE__/iam'
import { type CreateWorkspaceBody, type RenameWorkspaceBody, type WorkspaceImpactResponse, type WorkspaceItem, type WorkspaceListResponse, createWorkspaceBody, renameWorkspaceBody, workspaceImpactQuery, workspaceImpactResponse, workspaceItem, workspaceListQuery, workspaceListResponse, workspacePathParameters } from './workspace.controller.contract.js'

const listWorkspacesRequest = createRequestSchema({
  query: workspaceListQuery,
})

const workspaceRequest = createRequestSchema({
  pathParameters: workspacePathParameters,
})

const workspaceImpactRequest = createRequestSchema({
  pathParameters: workspacePathParameters,
  query: workspaceImpactQuery,
})

@Controller({
  prefix: 'console',
  tag: 'Workspace',
})
export class WorkspaceConsoleController {
  constructor(
    @Inject(ContextService)
    private readonly contextService: ContextService,
    @Inject(ListWorkspacesUseCase)
    private readonly listWorkspacesUseCase: ListWorkspacesUseCase,
    @Inject(GetWorkspaceUseCase)
    private readonly getWorkspaceUseCase: GetWorkspaceUseCase,
    @Inject(CreateWorkspaceUseCase)
    private readonly createWorkspaceUseCase: CreateWorkspaceUseCase,
    @Inject(UpdateWorkspaceUseCase)
    private readonly updateWorkspaceUseCase: UpdateWorkspaceUseCase,
    @Inject(GetWorkspaceImpactUseCase)
    private readonly getWorkspaceImpactUseCase: GetWorkspaceImpactUseCase,
    @Inject(DeleteWorkspaceOrchestrator)
    private readonly deleteWorkspaceOrchestrator: DeleteWorkspaceOrchestrator,
  ) {}

  @ACL(PERMISSION.console.workspace.read, { requireOrganization: true })
  @Route({
    description: 'Lists the workspaces.',
    method: 'GET',
    parameters: {
      query: workspaceListQuery,
    },
    path: 'workspaces',
    responses: {
      200: workspaceListResponse,
    },
    summary: 'List Workspaces',
  })
  async list(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Request(listWorkspacesRequest)
    request: RequestInput<typeof listWorkspacesRequest>,
  ): Promise<WorkspaceListResponse> {
    return this.listWorkspacesUseCase.execute({
      organization_id: profile.organization_id,
      query: request.query,
    }, {
      reader: acrossWorkspaces(readerFromContext(this.contextService.get(), 'team')),
    })
  }

  @ACL(PERMISSION.console.workspace.read, { requireOrganization: true })
  @Route({
    description: 'One workspace, with what can be done to it now.',
    method: 'GET',
    parameters: {
      pathParameters: workspacePathParameters,
    },
    path: 'workspaces/:workspace_id',
    responses: {
      200: workspaceItem,
    },
    summary: 'Get Workspace',
  })
  async read(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Request(workspaceRequest) request: RequestInput<typeof workspaceRequest>,
  ): Promise<WorkspaceItem> {
    const workspace = await this.getWorkspaceUseCase.execute({
      organization_id: profile.organization_id,
      workspace_id: request.pathParameters.workspace_id,
    }, {
      reader: acrossWorkspaces(readerFromContext(this.contextService.get(), 'team')),
    })

    return workspace.describe()
  }

  @ACL(PERMISSION.console.workspace.delete, { organizationWide: true, requireOrganization: true })
  @Route({
    description: 'Gets what an action on the workspace reaches.',
    method: 'GET',
    parameters: {
      pathParameters: workspacePathParameters,
      query: workspaceImpactQuery,
    },
    path: 'workspaces/:workspace_id/impact',
    responses: {
      200: workspaceImpactResponse,
    },
    summary: 'Get Workspace Impact',
  })
  async impact(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Request(workspaceImpactRequest)
    request: RequestInput<typeof workspaceImpactRequest>,
  ): Promise<WorkspaceImpactResponse> {
    return this.getWorkspaceImpactUseCase.execute({
      action: request.query.action,
      organization_id: profile.organization_id,
      session_id: profile.session_id,
      workspace_id: request.pathParameters.workspace_id,
    }, {
      reader: acrossWorkspaces(readerFromContext(this.contextService.get(), 'team')),
    })
  }

  @ACL(PERMISSION.console.workspace.create, { organizationWide: true, requireOrganization: true })
  @Route({
    description: 'Creates a workspace.',
    method: 'POST',
    parameters: {
      body: createWorkspaceBody,
    },
    path: 'workspaces',
    responses: {
      201: workspaceItem,
    },
    summary: 'Create Workspace',
  })
  async create(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Body() body: CreateWorkspaceBody,
  ): Promise<WorkspaceItem> {
    const workspace = await this.createWorkspaceUseCase.execute({
      name: body.name,
      organization_id: profile.organization_id,
    }, {
      reader: acrossWorkspaces(readerFromContext(this.contextService.get(), 'team')),
    })

    return workspace.describe()
  }

  @ACL(PERMISSION.console.workspace.update, { organizationWide: true, requireOrganization: true })
  @Route({
    description: 'Renames a workspace.',
    method: 'PATCH',
    parameters: {
      body: renameWorkspaceBody,
      pathParameters: workspacePathParameters,
    },
    path: 'workspaces/:workspace_id',
    responses: {
      200: workspaceItem,
    },
    summary: 'Update Workspace',
  })
  async rename(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Request(workspaceRequest) request: RequestInput<typeof workspaceRequest>,
    @Body() body: RenameWorkspaceBody,
  ): Promise<WorkspaceItem> {
    const workspace = await this.updateWorkspaceUseCase.execute({
      name: body.name,
      organization_id: profile.organization_id,
      workspace_id: request.pathParameters.workspace_id,
    }, {
      reader: acrossWorkspaces(readerFromContext(this.contextService.get(), 'team')),
    })

    return workspace.describe()
  }

  @ACL(PERMISSION.console.workspace.delete, { organizationWide: true, requireOrganization: true })
  @Route({
    description: 'Deletes a workspace.',
    method: 'DELETE',
    parameters: {
      pathParameters: workspacePathParameters,
    },
    path: 'workspaces/:workspace_id',
    responses: {
      204: {
        description: 'Workspace deleted.',
      },
    },
    summary: 'Delete Workspace',
  })
  async remove(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Request(workspaceRequest) request: RequestInput<typeof workspaceRequest>,
  ): Promise<void> {
    await this.deleteWorkspaceOrchestrator.execute({
      organization_id: profile.organization_id,
      workspace_id: request.pathParameters.workspace_id,
    }, {
      reader: acrossWorkspaces(readerFromContext(this.contextService.get(), 'team')),
    })
  }
}
