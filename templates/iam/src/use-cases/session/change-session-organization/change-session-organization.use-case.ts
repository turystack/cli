// turystack:file-if company
import { Inject, Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import {
  SessionOrganizationChanged,
} from '@/entities/session/index.js'
import type { ChangeSessionOrganizationInput, ChangeSessionOrganizationOptions } from '@/use-cases/session/change-session-organization/change-session-organization.types.js'

// The sessions acting for an organization that goes stay signed in, for none.
@Injectable()
export class ChangeSessionOrganizationUseCase {
  constructor(
    @InjectRepository('iam_session')
    private readonly sessionRepository: Repository<'iam_session'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  async execute(input: ChangeSessionOrganizationInput, options: ChangeSessionOrganizationOptions): Promise<void> {
    const sessionsOrganizationChanged = await this.sessionRepository.updateMany({ reader: options.reader,
      data: {
        organization_id: null,
// turystack:if workspaces
        workspace_id: null,
// turystack:end
      },
      where: (fields, { eq }) =>
        eq(fields.organization_id, input.organization_id),
    })

    for (const session of sessionsOrganizationChanged) {
      this.publisherService.publish(SessionOrganizationChanged, {
        ...session,
        identifier: eventIdentifier(session.session_id, session.updated_at),
      })
    }
  }
}
