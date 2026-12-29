import { Inject, Injectable } from '@nestjs/common'

import { ACTION_IMPACT_SAMPLE_MAX } from '@turystack/fields'
import { ClockService } from '@turystack/nestjs-context'
import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  MEMBER_RELATIONS,
  TEAM_CLIENT,
  UserRole,
} from '@/entities/user-role/index.js'
import type { GetUserRoleImpactInput, GetUserRoleImpactOptions } from '@/use-cases/user-role/get-user-role-impact/get-user-role-impact.types.js'

@Injectable()
export class GetUserRoleImpactUseCase {
  constructor(
    @InjectRepository('iam_user_role')
    private readonly userRoleRepository: Repository<'iam_user_role'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
  ) {}

  async execute(input: GetUserRoleImpactInput, options: GetUserRoleImpactOptions) {
    const now = this.clockService.now()
    const userRole = await this.userRoleRepository.findFirstOrThrow(
      { reader: options.reader,
        where: (fields, { and, eq }) =>
          and(
            eq(fields.user_role_id, input.user_role_id),
            eq(fields.audience, 'platform'),
          ),
        with: {
          ...MEMBER_RELATIONS,
          user: {
            columns: {
// turystack:if email_required
              email: true,
// turystack:end
              name: true,
// turystack:if !email_required
              phone: true,
// turystack:end
              user_id: true,
            },
            with: {
              sessions: {
                orderBy: (fields, { desc }) => desc(fields.last_used_at),
                where: (fields, { and, eq, gt }) =>
                  and(
                    eq(fields.client, TEAM_CLIENT),
                    eq(fields.status, 'active'),
                    gt(fields.expires_at, now),
                  ),
              },
            },
          },
        },
      },
      () => new iamExceptions.memberNotFound(),
    )
    const sessions = userRole.user?.sessions ?? []
    const userRoleWithinReach = userRole.isWithinReach(userRole.role, input.actor)
    const lastOperator = UserRole.isLastOperator(userRole.role)

    return {
      action: input.action,
      blocking: [
        ...(userRoleWithinReach
          ? []
          : [
              {
                code: iamExceptions.roleAboveYours.code,
                count: 1,
              },
            ]),
        ...(lastOperator
          ? [
              {
                code: iamExceptions.lastOperator.code,
                count: 1,
              },
            ]
          : []),
      ],
      impacted:
        sessions.length === 0
          ? []
          : [
              {
                count: sessions.length,
                kind: 'session',
                sample: sessions
                  .slice(0, ACTION_IMPACT_SAMPLE_MAX)
                  .map((session) => ({
                    id: session.session_id,
                    label: session.device ?? session.client,
                  })),
              },
            ],
      notice:
        userRole.user_id === input.actor.user_id ? 'iam.removes_yourself' : null,
      reversible: true,
    }
  }
}
