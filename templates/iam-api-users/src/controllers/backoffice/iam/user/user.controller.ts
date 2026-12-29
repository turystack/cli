// turystack:if customer_by_team
import { Body, Inject } from '@nestjs/common'

import { ACL, AuthenticatedProfile } from '@turystack/nestjs-access'
// turystack:else
import { Inject } from '@nestjs/common'

import { ACL } from '@turystack/nestjs-access'
// turystack:end
import {
  Controller,
  createRequestSchema,
  Request,
  type RequestInput,
  Route,
} from '@turystack/nestjs-server'
import { ContextService, readerFromContext } from '@turystack/nestjs-context'

import {
// turystack:if customer_by_team
  actorOf,
  CreateCustomerOrchestrator,
// turystack:end
  GetUserUseCase,
  ListUsersUseCase,
  PERMISSION,
// turystack:if customer_by_team
  type RequestProfile,
// turystack:end
} from '__SCOPE__/iam'
// turystack:if customer_by_team
import { type CreateUserBody, createUserBody } from './user.controller.contract.js'
// turystack:end
import { type PlatformUserItem, type PlatformUserListResponse, platformUserItem, platformUserListQuery, platformUserListResponse, userPathParameters } from './user.controller.contract.js'

const listUsersRequest = createRequestSchema({
  query: platformUserListQuery,
})

const userRequest = createRequestSchema({
  pathParameters: userPathParameters,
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
// turystack:if customer_by_team
    @Inject(CreateCustomerOrchestrator)
    private readonly createCustomerOrchestrator: CreateCustomerOrchestrator,
// turystack:end
  ) {}

  @ACL(PERMISSION.backoffice.user.read)
  @Route({
    description: 'Lists the people, each with the roles they hold.',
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
// turystack:if customer_by_team

  @ACL(PERMISSION.backoffice.user.create)
  @Route({
    description: 'Opens a customer account, which the person claims by proving the contact.',
    method: 'POST',
    parameters: {
      body: createUserBody,
    },
    path: 'users',
    responses: {
      201: platformUserItem,
    },
    summary: 'Register Customer',
  })
  async create(
    @AuthenticatedProfile() profile: RequestProfile,
    @Body() body: CreateUserBody,
  ): Promise<PlatformUserItem> {
    const user = await this.createCustomerOrchestrator.execute({
      ...body,
      actor: actorOf(profile),
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })

    return user.describe()
  }
// turystack:end
}
