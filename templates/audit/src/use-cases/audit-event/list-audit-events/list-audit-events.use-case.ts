import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { matchesTerm } from '@turystack/nestjs-database/postgresql'

import {
  AUDIT_EVENT_READ_RELATION,
  AUDIT_EVENT_SUBJECT_NAME_FIELDS,
  AuditEvent,
} from '@/entities/audit-event/index.js'
import type {
  ListAuditEventsInput,
  ListAuditEventsOptions,
} from '@/use-cases/audit-event/list-audit-events/list-audit-events.types.js'

@Injectable()
export class ListAuditEventsUseCase {
  constructor(
    @InjectRepository('audit_event')
    private readonly auditEventRepository: Repository<'audit_event'>,
  ) {}

  async execute(
    { query }: ListAuditEventsInput,
    options: ListAuditEventsOptions,
  ) {
    const search = query.search
    const page = await this.auditEventRepository.findPage({
      filter: {
        action: query.action,
        occurred_at: query.occurred_at,
// turystack:if company
        organization_id: query.organization_id,
// turystack:end
      },
      pagination: query.pagination,
      reader: options.reader,
      sort: query.sort,
      timeZone: query.tz,
      // Who acted, by the name they have now, or what was touched, by the name it had then.
      where: (fields, { or, related, sql }) =>
        search === undefined
          ? undefined
          : or(
              related.actor_user.some(
                (person) => matchesTerm(person.name, search.term, search.mode),
                {
                  withDeleted: true,
                },
              ),
              ...AUDIT_EVENT_SUBJECT_NAME_FIELDS.map((field) =>
                matchesTerm(
                  sql`(${fields.subject}->>${field})`,
                  search.term,
                  search.mode,
                ),
              ),
            ),
      with: AUDIT_EVENT_READ_RELATION,
    })

    return {
      ...page,
      data: page.data.map((auditEvent) => AuditEvent.describe(auditEvent)),
    }
  }
}
