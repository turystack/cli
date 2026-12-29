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
  GetUserRoleImpactUseCase,
  GetUserRoleUseCase,
  ListUserRolesUseCase,
  type RequestProfile,
  PERMISSION,
  RemoveMemberOrchestrator,
} from '__SCOPE__/iam'
import { type ChangeRoleBody, type MemberImpactResponse, type MemberItem, type MemberListResponse, changeRoleBody, memberImpactQuery, memberImpactResponse, memberItem, memberListQuery, memberListResponse, memberPathParameters } from './member.controller.contract.js'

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
  tag: 'UserRole',
})
export class MemberBackofficeController {
  constructor(
    @Inject(ContextService)
    private readonly contextService: ContextService,
    @Inject(ListUserRolesUseCase)
    private readonly listUserRolesUseCase: ListUserRolesUseCase,
    @Inject(GetUserRoleUseCase)
    private readonly getUserRoleUseCase: GetUserRoleUseCase,
    @Inject(GetUserRoleImpactUseCase)
    private readonly getUserRoleImpactUseCase: GetUserRoleImpactUseCase,
    @Inject(ChangeMemberRoleOrchestrator)
    private readonly changeMemberRoleOrchestrator: ChangeMemberRoleOrchestrator,
    @Inject(RemoveMemberOrchestrator)
    private readonly removeMemberOrchestrator: RemoveMemberOrchestrator,
  ) {}

  @ACL(PERMISSION.backoffice.member.read)
  @Route({
    description: 'Lists the members, with the role each holds.',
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
    @AuthenticatedProfile() profile: RequestProfile,
    @Request(listMembersRequest)
    request: RequestInput<typeof listMembersRequest>,
  ): Promise<MemberListResponse> {
    return this.listUserRolesUseCase.execute({
      actor: actorOf(profile),
      query: request.query,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

  @ACL(PERMISSION.backoffice.member.read)
  @Route({
    description: 'One member, with what can be done to them now.',
    method: 'GET',
    parameters: {
      pathParameters: memberPathParameters,
    },
    path: 'members/:user_role_id',
    responses: {
      200: memberItem,
    },
    summary: 'Get Member',
  })
  async read(
    @AuthenticatedProfile() profile: RequestProfile,
    @Request(memberRequest) request: RequestInput<typeof memberRequest>,
  ): Promise<MemberItem> {
    return this.getUserRoleUseCase.execute({
      actor: actorOf(profile),
      user_role_id: request.pathParameters.user_role_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

  @ACL(PERMISSION.backoffice.member.remove)
  @Route({
    description: 'Gets what an action on the member reaches.',
    method: 'GET',
    parameters: {
      pathParameters: memberPathParameters,
      query: memberImpactQuery,
    },
    path: 'members/:user_role_id/impact',
    responses: {
      200: memberImpactResponse,
    },
    summary: 'Get Member Impact',
  })
  async impact(
    @AuthenticatedProfile() profile: RequestProfile,
    @Request(memberImpactRequest)
    request: RequestInput<typeof memberImpactRequest>,
  ): Promise<MemberImpactResponse> {
    return this.getUserRoleImpactUseCase.execute({
      action: request.query.action,
      actor: actorOf(profile),
      user_role_id: request.pathParameters.user_role_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

  @ACL(PERMISSION.backoffice.member.change_role)
  @Route({
    description: 'Gives a member another role.',
    method: 'POST',
    parameters: {
      body: changeRoleBody,
      pathParameters: memberPathParameters,
    },
    path: 'members/:user_role_id::change-role',
    responses: {
      200: memberItem,
    },
    summary: 'Change Member Role',
  })
  async changeRole(
    @AuthenticatedProfile() profile: RequestProfile,
    @Request(memberRequest) request: RequestInput<typeof memberRequest>,
    @Body() body: ChangeRoleBody,
  ): Promise<MemberItem> {
    return this.changeMemberRoleOrchestrator.execute({
      actor: actorOf(profile),
      user_role_id: request.pathParameters.user_role_id,
      role_id: body.role_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

  @ACL(PERMISSION.backoffice.member.remove)
  @Route({
    description: 'Removes a member and ends their access to the backoffice.',
    method: 'DELETE',
    parameters: {
      pathParameters: memberPathParameters,
    },
    path: 'members/:user_role_id',
    responses: {
      204: {
        description: 'Member removed.',
      },
    },
    summary: 'Remove Member',
  })
  async remove(
    @AuthenticatedProfile() profile: RequestProfile,
    @Request(memberRequest) request: RequestInput<typeof memberRequest>,
  ): Promise<void> {
    await this.removeMemberOrchestrator.execute({
      actor: actorOf(profile),
      user_role_id: request.pathParameters.user_role_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }
}
