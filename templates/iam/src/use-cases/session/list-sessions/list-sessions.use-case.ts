import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import type { ListSessionsInput, ListSessionsOptions } from '@/use-cases/session/list-sessions/list-sessions.types.js'

@Injectable()
export class ListSessionsUseCase {
  constructor(
    @InjectRepository('iam_session')
    private readonly sessionRepository: Repository<'iam_session'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
  ) {}

  async execute(input: ListSessionsInput, options: ListSessionsOptions) {
    const page = await this.sessionRepository.findPage({ reader: options.reader,
      pagination: input.query.pagination,
      sort: [
        {
          direction: 'desc',
          field: 'last_used_at',
        },
      ],
      where: (fields, { and, eq, gt }) =>
        and(
          eq(fields.user_id, input.user_id),
          eq(fields.status, 'active'),
          gt(fields.expires_at, this.clockService.now()),
        ),
    })

    return {
      ...page,
      data: page.data.map((session) => session.describe(input.session_id)),
    }
  }
}
