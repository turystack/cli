// turystack:file-if company
import { Inject, Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import {
  SessionScopeChanged,
} from '@/entities/session/index.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import type { Session } from '@/entities/session/index.js'
import type { ChangeSessionScopeInput, ChangeSessionScopeOptions } from '@/use-cases/session/change-session-scope/change-session-scope.types.js'

@Injectable()
export class ChangeSessionScopeUseCase {
  constructor(
    @InjectRepository('iam_session')
    private readonly sessionRepository: Repository<'iam_session'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  async execute(input: ChangeSessionScopeInput, options: ChangeSessionScopeOptions): Promise<Session> {
    const session = await this.sessionRepository.findByIdOrThrow(
      input.session_id,
      () => new iamExceptions.sessionNotFound(), { reader: options.reader },
    )

    session.checkIfOwnedBy(input.user_id)

    const sessionScopeChanged = await this.sessionRepository.updateById(
      session.session_id,
      {
        organization_id: input.organization_id,
// turystack:if workspaces
        workspace_id: input.workspace_id,
// turystack:end
      }, { reader: options.reader },
    )

    this.publisherService.publish(SessionScopeChanged, {
      ...sessionScopeChanged,
      identifier: eventIdentifier(sessionScopeChanged.session_id, sessionScopeChanged.updated_at),
    })

    return sessionScopeChanged
  }
}
