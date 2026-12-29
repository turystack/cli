// turystack:file-if company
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
// turystack:if company_invite_only
  founderActorOf,
  GetCustomerOrganizationUseCase,
  GetInvitationUseCase,
// turystack:end
  GetOrganizationUseCase,
  GetPlatformOrganizationUseCase,
  GetSuspensionImpactUseCase,
// turystack:if company_invite_only
  InviteFirstOwnerOrchestrator,
  InviteOrganizationOrchestrator,
  ListInvitationsUseCase,
// turystack:end
  ListMembershipsUseCase,
  ListOrganizationsUseCase,
  PERMISSION,
  ReinstateOrganizationUseCase,
  type RequestProfile,
// turystack:if company_invite_only
  ResendFirstOwnerInvitationOrchestrator,
  RevokeInvitationUseCase,
// turystack:end
  SuspendOrganizationUseCase,
} from '__SCOPE__/iam'
import { type OrganizationImpactResponse, type OrganizationMemberListResponse, type PlatformOrganizationItem, type PlatformOrganizationListResponse, organizationImpactQuery, organizationImpactResponse, organizationMemberListResponse, organizationPathParameters, platformOrganizationItem, platformOrganizationListQuery, platformOrganizationListResponse } from './organization.controller.contract.js'
// turystack:if company_invite_only
import { type CreatedOrganizationItem, type CreateOrganizationBody, type InviteFirstOwnerBody, createdOrganizationItem, createOrganizationBody, inviteFirstOwnerBody, organizationInvitationPathParameters } from './organization.controller.contract.js'
import { type InvitationItem, type InvitationListResponse, invitationItem, invitationListQuery, invitationListResponse } from '@/controllers/backoffice/iam/invitation/invitation.controller.contract.js'
// turystack:if invite_link
import { type IssuedInvitationItem, issuedInvitationItem } from '@/controllers/backoffice/iam/invitation/invitation.controller.contract.js'
// turystack:end
// turystack:end
import { memberListQuery } from '@/controllers/backoffice/iam/member/member.controller.contract.js'
import { type EmptyBody, emptyBody } from '@/controllers/backoffice/iam/session/session.controller.contract.js'

const listOrganizationsRequest = createRequestSchema({
  query: platformOrganizationListQuery,
})

const organizationRequest = createRequestSchema({
  pathParameters: organizationPathParameters,
})

const organizationImpactRequest = createRequestSchema({
  pathParameters: organizationPathParameters,
  query: organizationImpactQuery,
})

const organizationMembersRequest = createRequestSchema({
  pathParameters: organizationPathParameters,
  query: memberListQuery,
})

// turystack:if company_invite_only
const organizationInvitationsRequest = createRequestSchema({
  pathParameters: organizationPathParameters,
  query: invitationListQuery,
})

const organizationInvitationRequest = createRequestSchema({
  pathParameters: organizationInvitationPathParameters,
})

// turystack:end
@Controller({
  prefix: 'backoffice',
  tag: 'Organization',
})
export class OrganizationBackofficeController {
  constructor(
    @Inject(ContextService)
    private readonly contextService: ContextService,
    @Inject(ListOrganizationsUseCase)
    private readonly listOrganizationsUseCase: ListOrganizationsUseCase,
    @Inject(GetOrganizationUseCase)
    private readonly getOrganizationUseCase: GetOrganizationUseCase,
    @Inject(GetPlatformOrganizationUseCase)
    private readonly getPlatformOrganizationUseCase: GetPlatformOrganizationUseCase,
    @Inject(GetSuspensionImpactUseCase)
    private readonly getSuspensionImpactUseCase: GetSuspensionImpactUseCase,
    @Inject(SuspendOrganizationUseCase)
    private readonly suspendOrganizationUseCase: SuspendOrganizationUseCase,
    @Inject(ReinstateOrganizationUseCase)
    private readonly reinstateOrganizationUseCase: ReinstateOrganizationUseCase,
    @Inject(ListMembershipsUseCase)
    private readonly listMembershipsUseCase: ListMembershipsUseCase,
// turystack:if company_invite_only
    @Inject(InviteOrganizationOrchestrator)
    private readonly inviteOrganizationOrchestrator: InviteOrganizationOrchestrator,
    @Inject(GetCustomerOrganizationUseCase)
    private readonly getCustomerOrganizationUseCase: GetCustomerOrganizationUseCase,
    @Inject(GetInvitationUseCase)
    private readonly getInvitationUseCase: GetInvitationUseCase,
    @Inject(ListInvitationsUseCase)
    private readonly listInvitationsUseCase: ListInvitationsUseCase,
    @Inject(InviteFirstOwnerOrchestrator)
    private readonly inviteFirstOwnerOrchestrator: InviteFirstOwnerOrchestrator,
    @Inject(ResendFirstOwnerInvitationOrchestrator)
    private readonly resendFirstOwnerInvitationOrchestrator: ResendFirstOwnerInvitationOrchestrator,
    @Inject(RevokeInvitationUseCase)
    private readonly revokeInvitationUseCase: RevokeInvitationUseCase,
// turystack:end
  ) {}

  @ACL(PERMISSION.backoffice.organization.read)
  @Route({
    description: 'Lists the organizations, newest first.',
    method: 'GET',
    parameters: {
      query: platformOrganizationListQuery,
    },
    path: 'organizations',
    responses: {
      200: platformOrganizationListResponse,
    },
    summary: 'List Organizations',
  })
  async list(
    @Request(listOrganizationsRequest)
    request: RequestInput<typeof listOrganizationsRequest>,
  ): Promise<PlatformOrganizationListResponse> {
    return this.listOrganizationsUseCase.execute({
      query: request.query,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

  @ACL(PERMISSION.backoffice.organization.read)
  @Route({
    description: 'One organization.',
    method: 'GET',
    parameters: {
      pathParameters: organizationPathParameters,
    },
    path: 'organizations/:organization_id',
    responses: {
      200: platformOrganizationItem,
    },
    summary: 'Get Organization',
  })
  async read(
    @Request(organizationRequest)
    request: RequestInput<typeof organizationRequest>,
  ): Promise<PlatformOrganizationItem> {
    return this.getPlatformOrganizationUseCase.execute({
      organization_id: request.pathParameters.organization_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

  @ACL(PERMISSION.backoffice.organization.read)
  @Route({
    description: 'Lists the members, with the role each holds.',
    method: 'GET',
    parameters: {
      pathParameters: organizationPathParameters,
      query: memberListQuery,
    },
    path: 'organizations/:organization_id/members',
    responses: {
      200: organizationMemberListResponse,
    },
    summary: 'List Organization Members',
  })
  async members(
    @AuthenticatedProfile() profile: RequestProfile,
    @Request(organizationMembersRequest)
    request: RequestInput<typeof organizationMembersRequest>,
  ): Promise<OrganizationMemberListResponse> {
    await this.getOrganizationUseCase.execute({
      organization_id: request.pathParameters.organization_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })

    return this.listMembershipsUseCase.execute({
      actor: actorOf(profile),
      organization_id: request.pathParameters.organization_id,
      query: request.query,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

// turystack:if company_invite_only
  @ACL(PERMISSION.backoffice.organization.read)
  @Route({
    description: 'Lists the invitations, newest first.',
    method: 'GET',
    parameters: {
      pathParameters: organizationPathParameters,
      query: invitationListQuery,
    },
    path: 'organizations/:organization_id/invitations',
    responses: {
      200: invitationListResponse,
    },
    summary: 'List Organization Invitations',
  })
  async invitations(
    @AuthenticatedProfile() profile: RequestProfile,
    @Request(organizationInvitationsRequest)
    request: RequestInput<typeof organizationInvitationsRequest>,
  ): Promise<InvitationListResponse> {
    await this.getCustomerOrganizationUseCase.execute({
      organization_id: request.pathParameters.organization_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })

    return this.listInvitationsUseCase.execute({
      actor: founderActorOf(profile),
      organization_id: request.pathParameters.organization_id,
      query: request.query,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

  @ACL(PERMISSION.backoffice.organization.read)
  @Route({
    description: 'One invitation, with what can be done with it now.',
    method: 'GET',
    parameters: {
      pathParameters: organizationInvitationPathParameters,
    },
    path: 'organizations/:organization_id/invitations/:invitation_id',
    responses: {
      200: invitationItem,
    },
    summary: 'Get Organization Invitation',
  })
  async invitation(
    @AuthenticatedProfile() profile: RequestProfile,
    @Request(organizationInvitationRequest)
    request: RequestInput<typeof organizationInvitationRequest>,
  ): Promise<InvitationItem> {
    await this.getCustomerOrganizationUseCase.execute({
      organization_id: request.pathParameters.organization_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })

    return this.getInvitationUseCase.execute({
      actor: founderActorOf(profile),
      invitation_id: request.pathParameters.invitation_id,
      organization_id: request.pathParameters.organization_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

// turystack:end
  @ACL(PERMISSION.backoffice.organization.suspend)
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
    @Request(organizationImpactRequest)
    request: RequestInput<typeof organizationImpactRequest>,
  ): Promise<OrganizationImpactResponse> {
    return this.getSuspensionImpactUseCase.execute({
      action: request.query.action,
      organization_id: request.pathParameters.organization_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

// turystack:if company_invite_only
  @ACL(PERMISSION.backoffice.organization.create)
  @Route({
    description: 'Creates an organization and invites its first owner.',
    method: 'POST',
    parameters: {
      body: createOrganizationBody,
    },
    path: 'organizations',
    responses: {
      201: createdOrganizationItem,
    },
    summary: 'Create Organization',
  })
  async create(
    @AuthenticatedProfile() profile: RequestProfile,
    @Body() body: CreateOrganizationBody,
  ): Promise<CreatedOrganizationItem> {
    return this.inviteOrganizationOrchestrator.execute({
      actor: founderActorOf(profile),
// turystack:if invite_to_email
      email: body.email,
// turystack:end
      name: body.name,
// turystack:if invite_to_phone
      phone: body.phone,
// turystack:end
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

  @ACL(PERMISSION.backoffice.organization_invitation.create)
  @Route({
    description: 'Invites the first owner of an organization nobody joined.',
    method: 'POST',
    parameters: {
      body: inviteFirstOwnerBody,
      pathParameters: organizationPathParameters,
    },
    path: 'organizations/:organization_id/invitations',
    responses: {
// turystack:if invite_link
      201: issuedInvitationItem,
// turystack:else
      201: invitationItem,
// turystack:end
    },
    summary: 'Invite First Owner',
  })
  async inviteFirstOwner(
    @AuthenticatedProfile() profile: RequestProfile,
    @Request(organizationRequest)
    request: RequestInput<typeof organizationRequest>,
    @Body() body: InviteFirstOwnerBody,
// turystack:if invite_link
  ): Promise<IssuedInvitationItem> {
// turystack:else
  ): Promise<InvitationItem> {
// turystack:end
    return this.inviteFirstOwnerOrchestrator.execute({
      actor: founderActorOf(profile),
// turystack:if invite_to_email
      email: body.email,
// turystack:end
      organization_id: request.pathParameters.organization_id,
// turystack:if invite_to_phone
      phone: body.phone,
// turystack:end
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

  @ACL(PERMISSION.backoffice.organization_invitation.resend)
  @Route({
    description: 'Resends an invitation with a new link and deadline.',
    method: 'POST',
    parameters: {
      body: emptyBody,
      pathParameters: organizationInvitationPathParameters,
    },
    path: 'organizations/:organization_id/invitations/:invitation_id::resend',
    responses: {
// turystack:if invite_link
      200: issuedInvitationItem,
// turystack:else
      200: invitationItem,
// turystack:end
    },
    summary: 'Resend Organization Invitation',
  })
  async resendInvitation(
    @AuthenticatedProfile() profile: RequestProfile,
    @Request(organizationInvitationRequest)
    request: RequestInput<typeof organizationInvitationRequest>,
    @Body() _body: EmptyBody,
// turystack:if invite_link
  ): Promise<IssuedInvitationItem> {
// turystack:else
  ): Promise<InvitationItem> {
// turystack:end
    return this.resendFirstOwnerInvitationOrchestrator.execute({
      actor: founderActorOf(profile),
      invitation_id: request.pathParameters.invitation_id,
      organization_id: request.pathParameters.organization_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

  @ACL(PERMISSION.backoffice.organization_invitation.revoke)
  @Route({
    description: 'Revokes a pending invitation.',
    method: 'POST',
    parameters: {
      body: emptyBody,
      pathParameters: organizationInvitationPathParameters,
    },
    path: 'organizations/:organization_id/invitations/:invitation_id::revoke',
    responses: {
      200: invitationItem,
    },
    summary: 'Revoke Organization Invitation',
  })
  async revokeInvitation(
    @Request(organizationInvitationRequest)
    request: RequestInput<typeof organizationInvitationRequest>,
    @Body() _body: EmptyBody,
  ): Promise<InvitationItem> {
    await this.getCustomerOrganizationUseCase.execute({
      organization_id: request.pathParameters.organization_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })

    return this.revokeInvitationUseCase.execute({
      invitation_id: request.pathParameters.invitation_id,
      organization_id: request.pathParameters.organization_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

// turystack:end
  @ACL(PERMISSION.backoffice.organization.suspend)
  @Route({
    description: 'Closes the organization to everyone in it.',
    method: 'POST',
    parameters: {
      body: emptyBody,
      pathParameters: organizationPathParameters,
    },
    path: 'organizations/:organization_id::suspend',
    responses: {
      200: platformOrganizationItem,
    },
    summary: 'Suspend Organization',
  })
  async suspend(
    @Request(organizationRequest)
    request: RequestInput<typeof organizationRequest>,
    @Body() _body: EmptyBody,
  ): Promise<PlatformOrganizationItem> {
    return this.suspendOrganizationUseCase.execute({
      organization_id: request.pathParameters.organization_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

  @ACL(PERMISSION.backoffice.organization.reinstate)
  @Route({
    description: 'Opens a suspended organization again.',
    method: 'POST',
    parameters: {
      body: emptyBody,
      pathParameters: organizationPathParameters,
    },
    path: 'organizations/:organization_id::reinstate',
    responses: {
      200: platformOrganizationItem,
    },
    summary: 'Reinstate Organization',
  })
  async reinstate(
    @Request(organizationRequest)
    request: RequestInput<typeof organizationRequest>,
    @Body() _body: EmptyBody,
  ): Promise<PlatformOrganizationItem> {
    return this.reinstateOrganizationUseCase.execute({
      organization_id: request.pathParameters.organization_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }
}
