// turystack:file-if workspaces
import { Inject, Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import {
  SessionWorkspaceChanged,
} from '@/entities/session/index.js'
import type { ChangeSessionWorkspaceInput, ChangeSessionWorkspaceOptions } from '@/use-cases/session/change-session-workspace/change-session-workspace.types.js'

// The sessions in a workspace that goes stay in its organization, on the whole of it.
@Injectable()
export class ChangeSessionWorkspaceUseCase {
  constructor(
    @InjectRepository('iam_session')
    private readonly sessionRepository: Repository<'iam_session'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  async execute(input: ChangeSessionWorkspaceInput, options: ChangeSessionWorkspaceOptions): Promise<void> {
    const sessionsWorkspaceChanged = await this.sessionRepository.updateMany({ reader: options.reader,
      data: {
        workspace_id: null,
      },
      where: (fields, { eq }) => eq(fields.workspace_id, input.workspace_id),
    })

    for (const session of sessionsWorkspaceChanged) {
      this.publisherService.publish(SessionWorkspaceChanged, {
        ...session,
        identifier: eventIdentifier(session.session_id, session.updated_at),
      })
    }
  }
}
