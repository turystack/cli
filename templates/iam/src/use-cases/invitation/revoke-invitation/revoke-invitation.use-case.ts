import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
import {
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  INVITATION_RELATIONS,
  InvitationRevoked,
} from '@/entities/invitation/index.js'
import type { RevokeInvitationInput, RevokeInvitationOptions } from '@/use-cases/invitation/revoke-invitation/revoke-invitation.types.js'

@Injectable()
export class RevokeInvitationUseCase {
  constructor(
    @InjectRepository('iam_invitation')
    private readonly invitationRepository: Repository<'iam_invitation'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  @Transactional()
  async execute(input: RevokeInvitationInput, options: RevokeInvitationOptions) {
    const now = this.clockService.now()
    const invitation = await this.invitationRepository.findFirstOrThrow(
      { reader: options.reader,
        where: (fields, { and, eq }) =>
          and(
            eq(fields.invitation_id, input.invitation_id),
            eq(fields.organization_id, input.organization_id),
          ),
        with: INVITATION_RELATIONS,
      },
      () => new iamExceptions.invitationNotFound(),
    )

    invitation.checkIfCanRevoke(now)

    const [invitationRevoked] = await this.invitationRepository.updateMany({ reader: options.reader,
      data: {
        revoked_at: now,
        status: 'revoked',
      },
      where: (fields, { and, eq }) =>
        and(
          eq(fields.invitation_id, invitation.invitation_id),
          eq(fields.status, 'pending'),
        ),
    })

    if (!invitationRevoked) {
      throw new iamExceptions.invitationClosed()
    }

    this.publisherService.publish(InvitationRevoked, invitationRevoked)

    return invitationRevoked.describe(invitation, now, true)
  }
}
