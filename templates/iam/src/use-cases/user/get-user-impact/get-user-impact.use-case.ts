import { Inject, Injectable } from '@nestjs/common'

import { ACTION_IMPACT_SAMPLE_MAX } from '@turystack/fields'
import { ClockService } from '@turystack/nestjs-context'
import { InjectRepository, type Repository } from '@turystack/nestjs-database'
// turystack:if workspaces
import { compact, uniqueBy } from '@turystack/utils'
// turystack:end
// turystack:if company && !workspaces
import { compact } from '@turystack/utils'
// turystack:end

import { iamExceptions } from '@/support/iam.exceptions.js'

import type { GetUserImpactInput, GetUserImpactOptions } from '@/use-cases/user/get-user-impact/get-user-impact.types.js'

// What deleting the account reaches.
@Injectable()
export class GetUserImpactUseCase {
  constructor(
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
  ) {}

  async execute(input: GetUserImpactInput, options: GetUserImpactOptions) {
    const now = this.clockService.now()
    const user = await this.userRepository.findByIdOrThrow(
      input.user_id,
      () =>
        new iamExceptions.userNotFound({
          user_id: input.user_id,
        }),
      {
        reader: options.reader,
        with: {
// turystack:if company
          memberships: {
            columns: {
              membership_id: true,
            },
            where: (_fields, { related }) => related.organization.some(),
            with: {
              organization: {
                columns: {
                  name: true,
                  organization_id: true,
                },
              },
            },
          },
// turystack:end
          sessions: {
            columns: {
              client: true,
              device: true,
              session_id: true,
            },
            orderBy: (fields, { desc }) => desc(fields.last_used_at),
            where: (fields, { and, eq, gt }) =>
              and(eq(fields.status, 'active'), gt(fields.expires_at, now)),
          },
        },
      },
    )

// turystack:if workspaces
    // A person may hold several workspaces of one organization: it counts once.
    const organizations = uniqueBy(
      compact(user.memberships.map((held) => held.organization)),
      (organization) => organization.organization_id,
    )
// turystack:end
// turystack:if company && !workspaces
    const organizations = compact(user.memberships.map((held) => held.organization))
// turystack:end

    return {
      action: input.action,
      blocking: input.blocking,
      impacted: [
        {
          count: user.sessions.length,
          kind: 'session',
          sample: user.sessions
            .slice(0, ACTION_IMPACT_SAMPLE_MAX)
            .map((session) => ({
              id: session.session_id,
              label: session.device ?? session.client,
            })),
        },
// turystack:if company
        {
          count: organizations.length,
          kind: 'organization',
          sample: organizations
            .slice(0, ACTION_IMPACT_SAMPLE_MAX)
            .map((organization) => ({
              id: organization.organization_id,
              label: organization.name,
            })),
        },
// turystack:end
      ].filter((impacted) => impacted.count > 0),
      notice: null,
      reversible: false,
    }
  }
}
