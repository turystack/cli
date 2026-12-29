import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { auditExceptions } from '@/support/audit.exceptions.js'

import {
  AUDIT_EVENT_READ_RELATION,
  AuditEvent,
} from '@/entities/audit-event/index.js'
import type {
  GetAuditEventInput,
  GetAuditEventOptions,
} from '@/use-cases/audit-event/get-audit-event/get-audit-event.types.js'

@Injectable()
export class GetAuditEventUseCase {
  constructor(
    @InjectRepository('audit_event')
    private readonly auditEventRepository: Repository<'audit_event'>,
  ) {}

  async execute(input: GetAuditEventInput, options: GetAuditEventOptions) {
    const auditEvent = await this.auditEventRepository.findByIdOrThrow(
      input.audit_event_id,
      () =>
        new auditExceptions.auditEventNotFound({
          audit_event_id: input.audit_event_id,
        }),
      {
        reader: options.reader,
        with: AUDIT_EVENT_READ_RELATION,
      },
    )

    return AuditEvent.describe(auditEvent)
  }
}
