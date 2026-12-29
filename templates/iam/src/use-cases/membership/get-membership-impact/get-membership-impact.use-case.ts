// turystack:file-if company
import { Inject, Injectable } from '@nestjs/common'

import { ACTION_IMPACT_SAMPLE_MAX } from '@turystack/fields'
import { ClockService } from '@turystack/nestjs-context'
import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { MEMBER_RELATIONS } from '@/entities/membership/index.js'
import type { GetMembershipImpactInput, GetMembershipImpactOptions } from '@/use-cases/membership/get-membership-impact/get-membership-impact.types.js'

@Injectable()
export class GetMembershipImpactUseCase {
  constructor(
    @InjectRepository('iam_membership')
    private readonly membershipRepository: Repository<'iam_membership'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
  ) {}

  async execute(input: GetMembershipImpactInput, options: GetMembershipImpactOptions) {
    const now = this.clockService.now()
    const membership = await this.membershipRepository.findFirstOrThrow(
      { reader: options.reader,
        where: (fields, { and, eq }) =>
          and(
            eq(fields.membership_id, input.membership_id),
            eq(fields.organization_id, input.organization_id),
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
                    eq(fields.organization_id, input.organization_id),
                    eq(fields.status, 'active'),
                    gt(fields.expires_at, now),
                  ),
              },
            },
          },
        },
      },
      () => new iamExceptions.membershipNotFound(),
    )
    const sessions = membership.user?.sessions ?? []
    const membershipWithinReach = membership.isWithinReach(membership.role, input.actor)
    const ownership = membership.ownershipOf(membership)
    const membershipLastOwner = membership.isLastOwner(ownership)
    const lastOwnerException = ownership.holds_operator
      ? iamExceptions.lastOperator
      : iamExceptions.lastOwner

    return {
      action: input.action,
      blocking: [
        ...(membershipWithinReach
          ? []
          : [
              {
                code: iamExceptions.roleAboveYours.code,
                count: 1,
              },
            ]),
        ...(membershipLastOwner
          ? [
              {
                code: lastOwnerException.code,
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
        membership.user_id === input.actor.user_id ? 'iam.removes_yourself' : null,
      reversible: true,
    }
  }
}
