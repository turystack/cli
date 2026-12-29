import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
import {
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import {
  SessionRevoked,
  SessionRotated,
} from '@/entities/session/index.js'
import type {
  RotateSessionInput,
  RotateSessionOutcome, RotateSessionOptions,
} from '@/use-cases/session/rotate-session/rotate-session.types.js'

@Injectable()
export class RotateSessionUseCase {
  constructor(
    @InjectRepository('iam_session')
    private readonly sessionRepository: Repository<'iam_session'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  @Transactional()
  async execute(input: RotateSessionInput, options: RotateSessionOptions): Promise<RotateSessionOutcome> {
    const now = this.clockService.now()
    const session = await this.sessionRepository.findFirst({ reader: options.reader,
      where: (fields, { eq, or }) =>
        or(
          eq(fields.refresh_token_hash, input.refresh_token_hash),
          eq(fields.previous_refresh_token_hash, input.refresh_token_hash),
        ),
    })

    if (!session) {
      return {
        outcome: 'refused',
      }
    }

    const rotation = session.rotationOf(input.refresh_token_hash, now)
    const otherClient =
      input.client !== undefined && session.client !== input.client

    // A replaced token presented again is reuse whatever the client.
    if (otherClient && rotation !== 'reuse') {
      return {
        outcome: 'refused',
      }
    }

    const answer = {
      client_id: session.client,
      session_id: session.session_id,
      user_id: session.user_id,
    }

    if (rotation === 'replay') {
      return {
        ...answer,
        outcome: 'replayed',
      }
    }

    if (rotation === 'reuse') {
      const sessionsRevoked = await this.sessionRepository.updateMany({ reader: options.reader,
        data: {
          revoke_reason: 'refresh_reuse',
          revoked_at: now,
          status: 'revoked',
        },
        where: (fields, { and, eq }) =>
          and(
            eq(fields.session_id, session.session_id),
            eq(fields.status, 'active'),
          ),
      })

      for (const row of sessionsRevoked) {
        this.publisherService.publish(SessionRevoked, row)
      }

      return {
        outcome: 'refused',
      }
    }

    if (rotation === 'refuse') {
      return {
        outcome: 'refused',
      }
    }

    const sessionsRotated = await this.sessionRepository.updateMany({ reader: options.reader,
      data: {
        expires_at: input.expires_at,
        last_used_at: now,
        previous_refresh_token_hash: input.refresh_token_hash,
        refresh_token_hash: input.next_refresh_token_hash,
      },
      where: (fields, { and, eq }) =>
        and(
          eq(fields.session_id, session.session_id),
          eq(fields.refresh_token_hash, input.refresh_token_hash),
          eq(fields.status, 'active'),
        ),
    })

    for (const row of sessionsRotated) {
      this.publisherService.publish(SessionRotated, {
        ...row,
        identifier: eventIdentifier(row.session_id, row.updated_at),
      })
    }

    if (sessionsRotated.length > 0) {
      return {
        ...answer,
        outcome: 'rotated',
      }
    }

    const rotatedSession = await this.sessionRepository.findById(session.session_id, { reader: options.reader })
    const rotatedSessionLive = rotatedSession?.isLive(now) ?? false

    if (!rotatedSessionLive) {
      return {
        outcome: 'refused',
      }
    }

    return {
      ...answer,
      outcome: 'replayed',
    }
  }
}
