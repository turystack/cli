import { Inject, Injectable } from '@nestjs/common'

import { type AuditRow, AuditTrailService } from '@turystack/nestjs-audit'
import {
  InjectRepository,
  type Repository,
  Transactional,
  violatesUnique,
} from '@turystack/nestjs-database'

import { namedSubject, sessionOriginOf } from '@/support/audit-subject.names.js'
import { violatesForeignKey } from '@/support/foreign-key-violation.js'

import {
  AUDIT_EVENT_MEMBER_ACTIONS,
  AuditEvent,
} from '@/entities/audit-event/index.js'
import type {
  RecordAuditEventInput,
  RecordAuditEventOptions,
} from '@/use-cases/audit-event/record-audit-event/record-audit-event.types.js'

@Injectable()
export class RecordAuditEventUseCase {
  constructor(
    @InjectRepository('audit_event')
    private readonly auditEventRepository: Repository<'audit_event'>,
    @Inject(AuditTrailService)
    private readonly auditTrailService: AuditTrailService,
  ) {}

  async execute(
    { event }: RecordAuditEventInput,
    options: RecordAuditEventOptions,
  ): Promise<void> {
    for (const row of this.auditTrailService.rowsOf(event).rows) {
      try {
        await this.recordRow(row, options)
      } catch (error) {
        const isRecorded = violatesUnique(
          error,
          'audit_event_fact_reference_key',
        )
        // Only a test run is ever deleted, and its last facts arrive after it.
        const isOrphan = violatesForeignKey(error)

        if (!(isRecorded || isOrphan)) {
          throw error
        }
      }
    }
  }

  // What the fact only had by id enters with the row, so the history keeps reading the same after a rename.
  @Transactional()
  private async recordRow(
    row: AuditRow,
    options: RecordAuditEventOptions,
  ): Promise<void> {
    const auditEventCreated = await this.auditEventRepository.insert(
      AuditEvent.fromTrail(row),
      options,
    )
    const isMemberAction = AUDIT_EVENT_MEMBER_ACTIONS.some(
      (action) => action === auditEventCreated.action,
    )

    if (isMemberAction) {
      await this.auditEventRepository.updateById(
        auditEventCreated.audit_event_id,
        {
          subject: namedSubject(),
        },
        options,
      )
    }

    if (auditEventCreated.action === 'session_created') {
      await this.auditEventRepository.updateById(
        auditEventCreated.audit_event_id,
        {
          ip_address: sessionOriginOf('ip_address'),
          user_agent: sessionOriginOf('user_agent'),
        },
        options,
      )
    }
  }
}
