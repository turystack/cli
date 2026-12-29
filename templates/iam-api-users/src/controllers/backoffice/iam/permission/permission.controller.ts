import { Inject } from '@nestjs/common'

import { ACL } from '@turystack/nestjs-access'
import { ContextService, readerFromContext } from '@turystack/nestjs-context'
import {
  Controller,
  createRequestSchema,
  Request,
  type RequestInput,
  Route,
} from '@turystack/nestjs-server'

import { ListPermissionsUseCase, PERMISSION } from '__SCOPE__/iam'
import { type PermissionListResponse, permissionListQuery, permissionListResponse } from './permission.controller.contract.js'

const listPermissionsRequest = createRequestSchema({
  query: permissionListQuery,
})

@Controller({
  prefix: 'backoffice',
  tag: 'Permission',
})
export class PermissionBackofficeController {
  constructor(
    @Inject(ContextService)
    private readonly contextService: ContextService,
    @Inject(ListPermissionsUseCase)
    private readonly listPermissionsUseCase: ListPermissionsUseCase,
  ) {}

  @ACL(PERMISSION.backoffice.role.read)
  @Route({
    description: 'Lists the keys a role may grant.',
    method: 'GET',
    parameters: {
      query: permissionListQuery,
    },
    path: 'permissions',
    responses: {
      200: permissionListResponse,
    },
    summary: 'List Permissions',
  })
  async list(
    @Request(listPermissionsRequest)
    request: RequestInput<typeof listPermissionsRequest>,
  ): Promise<PermissionListResponse> {
    return this.listPermissionsUseCase.execute({
      audiences: [
        'backoffice',
        'customer',
      ],
      query: request.query,
    }, {
      reader: readerFromContext(this.contextService.get(), 'operator'),
    })
  }
}
