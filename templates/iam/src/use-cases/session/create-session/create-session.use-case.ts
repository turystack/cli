import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
// turystack:if notice
import {
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
// turystack:else
import { InjectRepository, type Repository } from '@turystack/nestjs-database'
// turystack:end
import { PublisherService } from '@turystack/nestjs-events/publisher'
// turystack:if notice
import { NotificationService } from '@turystack/nestjs-notifications'
// turystack:end
// turystack:if notice && !notice_preference
import { userRealtimeChannel } from '@turystack/nestjs-notifications/realtime'
// turystack:end
import { omit } from '@turystack/utils'

import {
  Session,
  SessionCreated,
} from '@/entities/session/index.js'
// turystack:if notice
import { newSignInTopic } from '@/notifications/new-sign-in.topic.js'
// turystack:end
import type { CreateSessionInput, CreateSessionOptions } from '@/use-cases/session/create-session/create-session.types.js'

@Injectable()
export class CreateSessionUseCase {
  constructor(
    @InjectRepository('iam_session')
    private readonly sessionRepository: Repository<'iam_session'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
// turystack:if notice
    @Inject(NotificationService)
    private readonly notificationService: NotificationService,
// turystack:end
  ) {}

// turystack:if notice
  @Transactional()
// turystack:end
  async execute(input: CreateSessionInput, options: CreateSessionOptions): Promise<Pick<Session, 'session_id'>> {
    const sessionCreated = await this.sessionRepository.insert({
      client: input.client,
      device: Session.deviceOf(input.user_agent),
      expires_at: input.expires_at,
      ip_address: input.ip_address,
      last_used_at: this.clockService.now(),
      method: input.method,
      organization_id: input.organization_id,
      refresh_token_hash: input.refresh_token_hash,
      status: 'active',
      user_agent: input.user_agent,
      user_id: input.user_id,
// turystack:if workspaces
      workspace_id: input.organization_id === null ? null : input.workspace_id,
// turystack:end
    }, { reader: options.reader })

    // Where the person is stays in the session's row: a fact names who acted in its envelope alone.
    this.publisherService.publish(
      SessionCreated,
      omit(sessionCreated, [
        'ip_address',
        'user_agent',
      ]),
    )
// turystack:if notice

    this.notificationService.send(newSignInTopic, {
// turystack:if !notice_preference
      channel: userRealtimeChannel(sessionCreated.user_id),
// turystack:end
      identifier: eventIdentifier(sessionCreated.session_id),
      payload: {
        client: sessionCreated.client,
        device: sessionCreated.device,
        session_id: sessionCreated.session_id,
      },
// turystack:if notice_preference
      recipient_user_ids: [
        sessionCreated.user_id,
      ],
// turystack:end
    })
// turystack:end

    return {
      session_id: sessionCreated.session_id,
    }
  }
}
