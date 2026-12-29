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
  ChangeMemberRoleOrchestrator,
  GetMembershipImpactUseCase,
  GetMembershipUseCase,
  ListMembershipsUseCase,
  type OrganizationRequestProfile,
  PERMISSION,
  RemoveMemberOrchestrator,
} from '__SCOPE__/iam'
import { type ChangeRoleBody, type MemberImpactResponse, type MemberListResponse, type TeamMemberItem, changeRoleBody, memberImpactQuery, memberImpactResponse, memberListQuery, memberListResponse, memberPathParameters, teamMemberItem } from './member.controller.contract.js'

const listMembersRequest = createRequestSchema({
  query: memberListQuery,
})

const memberRequest = createRequestSchema({
  pathParameters: memberPathParameters,
})

const memberImpactRequest = createRequestSchema({
  pathParameters: memberPathParameters,
  query: memberImpactQuery,
})

@Controller({
  prefix: 'backoffice',
  tag: 'Membership',
})
export class MemberBackofficeController {
  constructor(
    @Inject(ContextService)
    private readonly contextService: ContextService,
    @Inject(ListMembershipsUseCase)
    private readonly listMembershipsUseCase: ListMembershipsUseCase,
    @Inject(GetMembershipUseCase)
    private readonly getMembershipUseCase: GetMembershipUseCase,
    @Inject(GetMembershipImpactUseCase)
    private readonly getMembershipImpactUseCase: GetMembershipImpactUseCase,
    @Inject(ChangeMemberRoleOrchestrator)
    private readonly changeMemberRoleOrchestrator: ChangeMemberRoleOrchestrator,
    @Inject(RemoveMemberOrchestrator)
    private readonly removeMemberOrchestrator: RemoveMemberOrchestrator,
  ) {}

  @ACL(PERMISSION.backoffice.member.read, { requireOrganization: true })
  @Route({
    description: 'Lists the platform’s team, with the role each holds.',
    method: 'GET',
    parameters: {
      query: memberListQuery,
    },
    path: 'members',
    responses: {
      200: memberListResponse,
    },
    summary: 'List Members',
  })
  async list(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Request(listMembersRequest)
    request: RequestInput<typeof listMembersRequest>,
  ): Promise<MemberListResponse> {
    return this.listMembershipsUseCase.execute({
      actor: actorOf(profile),
      organization_id: profile.organization_id,
      query: request.query,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

  @ACL(PERMISSION.backoffice.member.read, { requireOrganization: true })
  @Route({
    description: 'One member, with what can be done to them now.',
    method: 'GET',
    parameters: {
      pathParameters: memberPathParameters,
    },
    path: 'members/:membership_id',
    responses: {
      200: teamMemberItem,
    },
    summary: 'Get Member',
  })
  async read(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Request(memberRequest) request: RequestInput<typeof memberRequest>,
  ): Promise<TeamMemberItem> {
    return this.getMembershipUseCase.execute({
      actor: actorOf(profile),
      membership_id: request.pathParameters.membership_id,
      organization_id: profile.organization_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

  @ACL(PERMISSION.backoffice.member.remove, { requireOrganization: true })
  @Route({
    description: 'Gets what an action on the member reaches.',
    method: 'GET',
    parameters: {
      pathParameters: memberPathParameters,
      query: memberImpactQuery,
    },
    path: 'members/:membership_id/impact',
    responses: {
      200: memberImpactResponse,
    },
    summary: 'Get Member Impact',
  })
  async impact(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Request(memberImpactRequest)
    request: RequestInput<typeof memberImpactRequest>,
  ): Promise<MemberImpactResponse> {
    return this.getMembershipImpactUseCase.execute({
      action: request.query.action,
      actor: actorOf(profile),
      membership_id: request.pathParameters.membership_id,
      organization_id: profile.organization_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

  @ACL(PERMISSION.backoffice.member.change_role, { requireOrganization: true })
  @Route({
    description: 'Gives a member another role.',
    method: 'POST',
    parameters: {
      body: changeRoleBody,
      pathParameters: memberPathParameters,
    },
    path: 'members/:membership_id::change-role',
    responses: {
      200: teamMemberItem,
    },
    summary: 'Change Member Role',
  })
  async changeRole(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Request(memberRequest) request: RequestInput<typeof memberRequest>,
    @Body() body: ChangeRoleBody,
  ): Promise<TeamMemberItem> {
    return this.changeMemberRoleOrchestrator.execute({
      actor: actorOf(profile),
      membership_id: request.pathParameters.membership_id,
      organization_id: profile.organization_id,
      role_id: body.role_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

  @ACL(PERMISSION.backoffice.member.remove, { requireOrganization: true })
  @Route({
    description: 'Removes a member and ends their access to the backoffice.',
    method: 'DELETE',
    parameters: {
      pathParameters: memberPathParameters,
    },
    path: 'members/:membership_id',
    responses: {
      204: {
        description: 'Member removed.',
      },
    },
    summary: 'Remove Member',
  })
  async remove(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Request(memberRequest) request: RequestInput<typeof memberRequest>,
  ): Promise<void> {
    await this.removeMemberOrchestrator.execute({
      actor: actorOf(profile),
      membership_id: request.pathParameters.membership_id,
      organization_id: profile.organization_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }
}
