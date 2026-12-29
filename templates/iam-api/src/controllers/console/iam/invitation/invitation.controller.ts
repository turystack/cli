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
  GetInvitationUseCase,
  InviteMemberOrchestrator,
  ListInvitationsUseCase,
  type OrganizationRequestProfile,
  PERMISSION,
  ResendInvitationOrchestrator,
  RevokeInvitationUseCase,
} from '__SCOPE__/iam'
import { type CreateInvitationBody, type InvitationItem, type InvitationListResponse, createInvitationBody, invitationItem, invitationListQuery, invitationListResponse, invitationPathParameters } from './invitation.controller.contract.js'
// turystack:if invite_link
import { type IssuedInvitationItem, issuedInvitationItem } from './invitation.controller.contract.js'
// turystack:end
import { type EmptyBody, emptyBody } from '@/controllers/console/iam/session/session.controller.contract.js'

const listInvitationsRequest = createRequestSchema({
  query: invitationListQuery,
})

const invitationRequest = createRequestSchema({
  pathParameters: invitationPathParameters,
})

@Controller({
  prefix: 'console',
  tag: 'Invitation',
})
export class InvitationConsoleController {
  constructor(
    @Inject(ContextService)
    private readonly contextService: ContextService,
    @Inject(ListInvitationsUseCase)
    private readonly listInvitationsUseCase: ListInvitationsUseCase,
    @Inject(GetInvitationUseCase)
    private readonly getInvitationUseCase: GetInvitationUseCase,
    @Inject(InviteMemberOrchestrator)
    private readonly inviteMemberOrchestrator: InviteMemberOrchestrator,
    @Inject(ResendInvitationOrchestrator)
    private readonly resendInvitationOrchestrator: ResendInvitationOrchestrator,
    @Inject(RevokeInvitationUseCase)
    private readonly revokeInvitationUseCase: RevokeInvitationUseCase,
  ) {}

  @ACL(PERMISSION.console.member.read, { requireOrganization: true })
  @Route({
    description: 'Lists the invitations, newest first.',
    method: 'GET',
    parameters: {
      query: invitationListQuery,
    },
    path: 'invitations',
    responses: {
      200: invitationListResponse,
    },
    summary: 'List Invitations',
  })
  async list(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Request(listInvitationsRequest)
    request: RequestInput<typeof listInvitationsRequest>,
  ): Promise<InvitationListResponse> {
    return this.listInvitationsUseCase.execute({
      actor: actorOf(profile),
      organization_id: profile.organization_id,
      query: request.query,
    }, {
      reader: readerFromContext(this.contextService.get(), 'team'),
    })
  }

  @ACL(PERMISSION.console.member.read, { requireOrganization: true })
  @Route({
    description: 'One invitation, with what can be done with it now.',
    method: 'GET',
    parameters: {
      pathParameters: invitationPathParameters,
    },
    path: 'invitations/:invitation_id',
    responses: {
      200: invitationItem,
    },
    summary: 'Get Invitation',
  })
  async read(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Request(invitationRequest)
    request: RequestInput<typeof invitationRequest>,
  ): Promise<InvitationItem> {
    return this.getInvitationUseCase.execute({
      actor: actorOf(profile),
      invitation_id: request.pathParameters.invitation_id,
      organization_id: profile.organization_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'team'),
    })
  }

  @ACL(PERMISSION.console.member.invite, { organizationWide: true, requireOrganization: true })
  @Route({
    description: 'Invites a person with a role.',
    method: 'POST',
    parameters: {
      body: createInvitationBody,
    },
    path: 'invitations',
    responses: {
// turystack:if invite_link
      201: issuedInvitationItem,
// turystack:else
      201: invitationItem,
// turystack:end
    },
    summary: 'Invite Person',
  })
  async create(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Body() body: CreateInvitationBody,
// turystack:if invite_link
  ): Promise<IssuedInvitationItem> {
// turystack:else
  ): Promise<InvitationItem> {
// turystack:end
    return this.inviteMemberOrchestrator.execute({
      actor: actorOf(profile),
// turystack:if invite_to_email
      email: body.email,
// turystack:end
      organization_id: profile.organization_id,
// turystack:if invite_to_phone
      phone: body.phone,
// turystack:end
      role_id: body.role_id,
// turystack:if invite_workspace_choice
      workspace_id: body.workspace_id,
// turystack:end
    }, {
      reader: acrossWorkspaces(readerFromContext(this.contextService.get(), 'team')),
    })
  }

  @ACL(PERMISSION.console.invitation.resend, { organizationWide: true, requireOrganization: true })
  @Route({
    description: 'Resends an invitation with a new link and deadline.',
    method: 'POST',
    parameters: {
      body: emptyBody,
      pathParameters: invitationPathParameters,
    },
    path: 'invitations/:invitation_id::resend',
    responses: {
// turystack:if invite_link
      200: issuedInvitationItem,
// turystack:else
      200: invitationItem,
// turystack:end
    },
    summary: 'Resend Invitation',
  })
  async resend(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Request(invitationRequest)
    request: RequestInput<typeof invitationRequest>,
    @Body() _body: EmptyBody,
// turystack:if invite_link
  ): Promise<IssuedInvitationItem> {
// turystack:else
  ): Promise<InvitationItem> {
// turystack:end
    return this.resendInvitationOrchestrator.execute({
      actor: actorOf(profile),
      invitation_id: request.pathParameters.invitation_id,
      organization_id: profile.organization_id,
    }, {
      reader: acrossWorkspaces(readerFromContext(this.contextService.get(), 'team')),
    })
  }

  @ACL(PERMISSION.console.invitation.revoke, { organizationWide: true, requireOrganization: true })
  @Route({
    description: 'Revokes a pending invitation.',
    method: 'POST',
    parameters: {
      body: emptyBody,
      pathParameters: invitationPathParameters,
    },
    path: 'invitations/:invitation_id::revoke',
    responses: {
      200: invitationItem,
    },
    summary: 'Revoke Invitation',
  })
  async revoke(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Request(invitationRequest)
    request: RequestInput<typeof invitationRequest>,
    @Body() _body: EmptyBody,
  ): Promise<InvitationItem> {
    return this.revokeInvitationUseCase.execute({
      invitation_id: request.pathParameters.invitation_id,
      organization_id: profile.organization_id,
    }, {
      reader: acrossWorkspaces(readerFromContext(this.contextService.get(), 'team')),
    })
  }
}
