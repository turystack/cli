import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import {
  Invitation,
  INVITATION_RELATIONS,
  type InvitationStatus,
} from '@/entities/invitation/index.js'
import type { ListInvitationsInput, ListInvitationsOptions } from '@/use-cases/invitation/list-invitations/list-invitations.types.js'

const COLUMN = {
  created_at: 'created_at',
// turystack:if invite_to_email
  email: 'email',
// turystack:end
  expires_at: 'expires_at',
// turystack:if invite_to_phone
  phone: 'phone',
// turystack:end
  status: 'status',
} as const

@Injectable()
export class ListInvitationsUseCase {
  constructor(
    @InjectRepository('iam_invitation')
    private readonly invitationRepository: Repository<'iam_invitation'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
  ) {}

  async execute(input: ListInvitationsInput, options: ListInvitationsOptions) {
    const now = this.clockService.now()
    const status = input.query.status
    const statuses: InvitationStatus[] =
      status?.operator === 'in' || status?.operator === 'not_in'
        ? status.values
        : []
    const page = await this.invitationRepository.findPage({ reader: options.reader,
      filter: {
        role_id: input.query.role_id,
      },
      pagination: input.query.pagination,
      search: input.query.search && {
        ...input.query.search,
        fields: input.query.search.fields.map((field) => COLUMN[field]),
      },
      sort: input.query.sort.map((term) => ({
        ...term,
        field: COLUMN[term.field],
      })),
      where:
        statuses.length === 0
          ? {
              organization_id: input.organization_id,
            }
          : (fields, { and, eq, gt, lte, not, or }) => {
              const conditions = statuses.map((wanted) => {
                switch (wanted) {
                  case 'pending':
                    return and(
                      eq(fields.status, 'pending'),
                      gt(fields.expires_at, now),
                    )
                  case 'expired':
                    return or(
                      eq(fields.status, 'expired'),
                      and(
                        eq(fields.status, 'pending'),
                        lte(fields.expires_at, now),
                      ),
                    )
                  default:
                    return eq(fields.status, wanted)
                }
              })
              const matching = or(...conditions)

              return and(
                eq(fields.organization_id, input.organization_id),
                status?.operator === 'not_in' && matching
                  ? not(matching)
                  : matching,
              )
            },
      with: INVITATION_RELATIONS,
    })

    return {
      ...page,
      data: page.data.map((invitation) =>
        invitation.describe(
          invitation,
          now,
          Invitation.isWithinReach(invitation.role, input.actor),
        ),
      ),
    }
  }
}
