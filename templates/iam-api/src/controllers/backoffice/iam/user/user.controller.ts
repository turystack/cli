import { Inject } from '@nestjs/common'

import { ACL } from '@turystack/nestjs-access'
import {
  Controller,
  createRequestSchema,
  Request,
  type RequestInput,
  Route,
} from '@turystack/nestjs-server'
import { ContextService, readerFromContext } from '@turystack/nestjs-context'

import {
  GetUserUseCase,
  ListMembershipsUseCase,
  ListUsersUseCase,
  PERMISSION,
} from '__SCOPE__/iam'
import { type PlatformUserItem, type PlatformUserListResponse, type UserMembershipListResponse, platformUserItem, platformUserListQuery, platformUserListResponse, userMembershipListQuery, userMembershipListResponse, userPathParameters } from './user.controller.contract.js'

const listUsersRequest = createRequestSchema({
  query: platformUserListQuery,
})

const userRequest = createRequestSchema({
  pathParameters: userPathParameters,
})

const listUserMembershipsRequest = createRequestSchema({
  pathParameters: userPathParameters,
  query: userMembershipListQuery,
})

@Controller({
  prefix: 'backoffice',
  tag: 'User',
})
export class UserBackofficeController {
  constructor(
    @Inject(ContextService)
    private readonly contextService: ContextService,
    @Inject(ListUsersUseCase)
    private readonly listUsersUseCase: ListUsersUseCase,
    @Inject(GetUserUseCase)
    private readonly getUserUseCase: GetUserUseCase,
    @Inject(ListMembershipsUseCase)
    private readonly listMembershipsUseCase: ListMembershipsUseCase,
  ) {}

  @ACL(PERMISSION.backoffice.user.read)
  @Route({
    description: 'Lists the people, each with their organizations.',
    method: 'GET',
    parameters: {
      query: platformUserListQuery,
    },
    path: 'users',
    responses: {
      200: platformUserListResponse,
    },
    summary: 'List Users',
  })
  async list(
    @Request(listUsersRequest) request: RequestInput<typeof listUsersRequest>,
  ): Promise<PlatformUserListResponse> {
    return this.listUsersUseCase.execute({
      query: request.query,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }

  @ACL(PERMISSION.backoffice.user.read)
  @Route({
    description: 'One person.',
    method: 'GET',
    parameters: {
      pathParameters: userPathParameters,
    },
    path: 'users/:user_id',
    responses: {
      200: platformUserItem,
    },
    summary: 'Get User',
  })
  async read(
    @Request(userRequest) request: RequestInput<typeof userRequest>,
  ): Promise<PlatformUserItem> {
    const user = await this.getUserUseCase.execute({
      user_id: request.pathParameters.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })

    return user.describe()
  }

  @ACL(PERMISSION.backoffice.user.read)
  @Route({
    description: 'Lists the memberships, each with its role.',
    method: 'GET',
    parameters: {
      pathParameters: userPathParameters,
      query: userMembershipListQuery,
    },
    path: 'users/:user_id/memberships',
    responses: {
      200: userMembershipListResponse,
    },
    summary: 'List User Memberships',
  })
  async memberships(
    @Request(listUserMembershipsRequest)
    request: RequestInput<typeof listUserMembershipsRequest>,
  ): Promise<UserMembershipListResponse> {
    await this.getUserUseCase.execute({
      user_id: request.pathParameters.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })

    return this.listMembershipsUseCase.execute({
      query: request.query,
      user_id: request.pathParameters.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }
}
