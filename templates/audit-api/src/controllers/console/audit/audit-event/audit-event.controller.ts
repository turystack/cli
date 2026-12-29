// turystack:file-if company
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

import {
  GetAuditEventUseCase,
  ListAuditEventsUseCase,
} from '__SCOPE__/audit'
import { PERMISSION } from '__SCOPE__/iam'

import {
  type AuditEventItem,
  type AuditEventListResponse,
  auditEventItem,
  auditEventListQuery,
  auditEventListResponse,
  auditEventPathParameters,
} from './audit-event.controller.contract.js'

const listRequest = createRequestSchema({
  query: auditEventListQuery,
})

const auditEventRequest = createRequestSchema({
  pathParameters: auditEventPathParameters,
})

@Controller({
  prefix: 'console',
  tag: 'AuditEvent',
})
export class AuditEventConsoleController {
  constructor(
    @Inject(ContextService)
    private readonly contextService: ContextService,
    @Inject(ListAuditEventsUseCase)
    private readonly listAuditEventsUseCase: ListAuditEventsUseCase,
    @Inject(GetAuditEventUseCase)
    private readonly getAuditEventUseCase: GetAuditEventUseCase,
  ) {}

  @ACL(PERMISSION.console.audit.read, {
    requireOrganization: true,
  })
  @Route({
    description: 'What was done in the organization, newest first.',
    method: 'GET',
    parameters: {
      query: auditEventListQuery,
    },
    path: 'audit-events',
    responses: {
      200: auditEventListResponse,
    },
    summary: 'List Audit Events',
  })
  async list(
    @Request(listRequest) request: RequestInput<typeof listRequest>,
  ): Promise<AuditEventListResponse> {
    const reader = readerFromContext(this.contextService.get(), 'team')

    return this.listAuditEventsUseCase.execute(
      {
        query: request.query,
      },
      {
        reader,
      },
    )
  }

  @ACL(PERMISSION.console.audit.read, {
    requireOrganization: true,
  })
  @Route({
    description: 'One action of the history, with what it changed.',
    method: 'GET',
    parameters: {
      pathParameters: auditEventPathParameters,
    },
    path: 'audit-events/:audit_event_id',
    responses: {
      200: auditEventItem,
    },
    summary: 'Get Audit Event',
  })
  async read(
    @Request(auditEventRequest) request: RequestInput<typeof auditEventRequest>,
  ): Promise<AuditEventItem> {
    const reader = readerFromContext(this.contextService.get(), 'team')

    return this.getAuditEventUseCase.execute(
      {
        audit_event_id: request.pathParameters.audit_event_id,
      },
      {
        reader,
      },
    )
  }
}
