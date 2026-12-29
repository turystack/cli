import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
import {
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import {
  SessionRevoked,
} from '@/entities/session/index.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import type { RevokeSessionsInput, RevokeSessionsOptions } from '@/use-cases/session/revoke-sessions/revoke-sessions.types.js'

@Injectable()
export class RevokeSessionsUseCase {
  constructor(
    @InjectRepository('iam_session')
    private readonly sessionRepository: Repository<'iam_session'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  @Transactional()
  async execute(input: RevokeSessionsInput, options: RevokeSessionsOptions): Promise<{
    revoked: number
  }> {
    const now = this.clockService.now()
    const signingOut =
      'refresh_token_hash' in input || 'access_token_session_id' in input

    if (signingOut) {
      const { client } = input
      const sessionsRevoked = await this.sessionRepository.updateMany({ reader: options.reader,
        data: {
          revoke_reason: 'sign_out',
          revoked_at: now,
          status: 'revoked',
        },
        where: (fields, { and, eq, or }) =>
          and(
            'access_token_session_id' in input
              ? eq(fields.session_id, input.access_token_session_id)
              : or(
                  eq(fields.refresh_token_hash, input.refresh_token_hash),
                  eq(
                    fields.previous_refresh_token_hash,
                    input.refresh_token_hash,
                  ),
                ),
            client === undefined ? undefined : eq(fields.client, client),
            eq(fields.status, 'active'),
          ),
      })

      for (const session of sessionsRevoked) {
        this.publisherService.publish(SessionRevoked, session)
      }

      return {
        revoked: sessionsRevoked.length,
      }
    }

    const one = 'session_id' in input

    if (one) {
      const session = await this.sessionRepository.findByIdOrThrow(
        input.session_id,
        () => new iamExceptions.sessionNotFound(), { reader: options.reader },
      )

      session.checkIfOwnedBy(input.user_id)
      session.checkIfLive(now)

      const [sessionRevoked] = await this.sessionRepository.updateMany({ reader: options.reader,
        data: {
          revoke_reason:
            session.session_id === input.current_session_id
              ? 'sign_out'
              : 'signed_out_elsewhere',
          revoked_at: now,
          status: 'revoked',
        },
        where: (fields, { and, eq }) =>
          and(
            eq(fields.session_id, session.session_id),
            eq(fields.status, 'active'),
          ),
      })

      if (!sessionRevoked) {
        throw new iamExceptions.sessionNotFound()
      }

      this.publisherService.publish(SessionRevoked, sessionRevoked)

      return {
        revoked: 1,
      }
    }

    const sessionsRevoked = await this.sessionRepository.updateMany({ reader: options.reader,
      data: {
        revoke_reason: input.reason,
        revoked_at: now,
        status: 'revoked',
      },
      where: (fields, { and, eq, ne }) =>
        and(
          eq(fields.user_id, input.user_id),
          eq(fields.status, 'active'),
          input.keep_session_id === undefined ? undefined : ne(fields.session_id, input.keep_session_id),
          input.organization_id === undefined
            ? undefined
            : eq(fields.organization_id, input.organization_id),
        ),
    })

    for (const session of sessionsRevoked) {
      this.publisherService.publish(SessionRevoked, session)
    }

    return {
      revoked: sessionsRevoked.length,
    }
  }
}
