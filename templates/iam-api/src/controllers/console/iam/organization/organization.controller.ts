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
// turystack:if open_sign_up
  CreateOrganizationOrchestrator,
// turystack:end
  DeleteOrganizationOrchestrator,
  GetOrganizationImpactUseCase,
  GetOrganizationUseCase,
  ListOrganizationsUseCase,
  type OrganizationRequestProfile,
  PERMISSION,
  type RequestProfile,
  UpdateOrganizationUseCase,
} from '__SCOPE__/iam'
// turystack:if open_sign_up
import { ownOrganizationItem } from '@/controllers/console/iam/member/member.controller.contract.js'
// turystack:end
// turystack:if open_sign_up
import { type CreateOrganizationBody, type OrganizationImpactResponse, type OrganizationResponse, type OwnOrganizationItem, type OwnOrganizationListResponse, type UpdateOrganizationBody, createOrganizationBody, organizationImpactQuery, organizationImpactResponse, organizationPathParameters, organizationResponse, ownOrganizationListQuery, ownOrganizationListResponse, updateOrganizationBody } from './organization.controller.contract.js'
// turystack:else
import { type OrganizationImpactResponse, type OrganizationResponse, type OwnOrganizationListResponse, type UpdateOrganizationBody, organizationImpactQuery, organizationImpactResponse, organizationPathParameters, organizationResponse, ownOrganizationListQuery, ownOrganizationListResponse, updateOrganizationBody } from './organization.controller.contract.js'
// turystack:end

const ownOrganizationsRequest = createRequestSchema({
  query: ownOrganizationListQuery,
})

const organizationRequest = createRequestSchema({
  pathParameters: organizationPathParameters,
})

const organizationImpactRequest = createRequestSchema({
  pathParameters: organizationPathParameters,
  query: organizationImpactQuery,
})

@Controller({
  prefix: 'console',
  tag: 'Organization',
})
export class OrganizationConsoleController {
  constructor(
    @Inject(ContextService)
    private readonly contextService: ContextService,
    @Inject(ListOrganizationsUseCase)
    private readonly listOrganizationsUseCase: ListOrganizationsUseCase,
    @Inject(GetOrganizationUseCase)
    private readonly getOrganizationUseCase: GetOrganizationUseCase,
    @Inject(UpdateOrganizationUseCase)
    private readonly updateOrganizationUseCase: UpdateOrganizationUseCase,
// turystack:if open_sign_up
    @Inject(CreateOrganizationOrchestrator)
    private readonly createOrganizationOrchestrator: CreateOrganizationOrchestrator,
// turystack:end
    @Inject(GetOrganizationImpactUseCase)
    private readonly getOrganizationImpactUseCase: GetOrganizationImpactUseCase,
    @Inject(DeleteOrganizationOrchestrator)
    private readonly deleteOrganizationOrchestrator: DeleteOrganizationOrchestrator,
  ) {}

  @ACL(PERMISSION.console.organization.list)
  @Route({
    description: 'Lists the organizations the signed-in account belongs to.',
    method: 'GET',
    parameters: {
      query: ownOrganizationListQuery,
    },
    path: 'organizations',
    responses: {
      200: ownOrganizationListResponse,
    },
    summary: 'List Organizations',
  })
  async list(
    @AuthenticatedProfile() profile: RequestProfile,
    @Request(ownOrganizationsRequest)
    request: RequestInput<typeof ownOrganizationsRequest>,
  ): Promise<OwnOrganizationListResponse> {
    return this.listOrganizationsUseCase.execute({
      current_organization_id: profile.organization_id,
      kind: 'customer',
      member_id: profile.user_id,
      query: request.query,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })
  }

  @ACL(PERMISSION.console.organization.read, { requireOrganization: true })
  @Route({
    description: 'The organization the session acts for, and its settings.',
    method: 'GET',
    parameters: {
      pathParameters: organizationPathParameters,
    },
    path: 'organizations/:organization_id',
    responses: {
      200: organizationResponse,
    },
    summary: 'Get Organization',
  })
  async read(
    @Request(organizationRequest)
    request: RequestInput<typeof organizationRequest>,
  ): Promise<OrganizationResponse> {
    return this.getOrganizationUseCase.execute({
      organization_id: request.pathParameters.organization_id,
    }, {
      reader: acrossWorkspaces(readerFromContext(this.contextService.get(), 'team')),
    })
  }

  @ACL(PERMISSION.console.organization.delete, { organizationWide: true, requireOrganization: true })
  @Route({
    description: 'Gets what an action on the organization reaches.',
    method: 'GET',
    parameters: {
      pathParameters: organizationPathParameters,
      query: organizationImpactQuery,
    },
    path: 'organizations/:organization_id/impact',
    responses: {
      200: organizationImpactResponse,
    },
    summary: 'Get Organization Impact',
  })
  async impact(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Request(organizationImpactRequest)
    request: RequestInput<typeof organizationImpactRequest>,
  ): Promise<OrganizationImpactResponse> {
    return this.getOrganizationImpactUseCase.execute({
      action: request.query.action,
      organization_id: request.pathParameters.organization_id,
      user_id: profile.user_id,
    }, {
      reader: acrossWorkspaces(readerFromContext(this.contextService.get(), 'team')),
    })
  }

// turystack:if open_sign_up
  @ACL(PERMISSION.console.organization.create)
  @Route({
    description: 'Creates another organization for the signed-in account.',
    method: 'POST',
    parameters: {
      body: createOrganizationBody,
    },
    path: 'organizations',
    responses: {
      201: ownOrganizationItem,
    },
    summary: 'Create Organization',
  })
  async create(
    @AuthenticatedProfile() profile: RequestProfile,
    @Body() body: CreateOrganizationBody,
  ): Promise<OwnOrganizationItem> {
    return this.createOrganizationOrchestrator.execute({
      name: body.name,
      user_id: profile.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })
  }

// turystack:end
  @ACL(PERMISSION.console.organization.update, { organizationWide: true, requireOrganization: true })
  @Route({
    description: 'Updates the name, the slug or the workspace mode.',
    method: 'PATCH',
    parameters: {
      body: updateOrganizationBody,
      pathParameters: organizationPathParameters,
    },
    path: 'organizations/:organization_id',
    responses: {
      200: organizationResponse,
    },
    summary: 'Update Organization',
  })
  async update(
    @Request(organizationRequest)
    request: RequestInput<typeof organizationRequest>,
    @Body() body: UpdateOrganizationBody,
  ): Promise<OrganizationResponse> {
    return this.updateOrganizationUseCase.execute({
      name: body.name,
      organization_id: request.pathParameters.organization_id,
      slug: body.slug,
      workspace_mode: body.workspace_mode,
    }, {
      reader: acrossWorkspaces(readerFromContext(this.contextService.get(), 'team')),
    })
  }

  @ACL(PERMISSION.console.organization.delete, { organizationWide: true, requireOrganization: true })
  @Route({
    description: 'Deletes the organization the session acts for.',
    method: 'DELETE',
    parameters: {
      pathParameters: organizationPathParameters,
    },
    path: 'organizations/:organization_id',
    responses: {
      204: {
        description: 'Organization deleted.',
      },
    },
    summary: 'Delete Organization',
  })
  async remove(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Request(organizationRequest)
    request: RequestInput<typeof organizationRequest>,
  ): Promise<void> {
    await this.deleteOrganizationOrchestrator.execute({
      organization_id: request.pathParameters.organization_id,
      organization_kind: 'customer',
      session_id: profile.session_id,
      user_id: profile.user_id,
    }, {
      reader: acrossWorkspaces(readerFromContext(this.contextService.get(), 'team')),
    })
  }
}
