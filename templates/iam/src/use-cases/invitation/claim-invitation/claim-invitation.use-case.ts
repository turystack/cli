import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import {
  InvitationClaimed,
} from '@/entities/invitation/index.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import type { Invitation } from '@/entities/invitation/index.js'
import type { ClaimInvitationInput, ClaimInvitationOptions } from '@/use-cases/invitation/claim-invitation/claim-invitation.types.js'

// Only a pending invitation is claimed, so two acceptances of one link make one member.
@Injectable()
export class ClaimInvitationUseCase {
  constructor(
    @InjectRepository('iam_invitation')
    private readonly invitationRepository: Repository<'iam_invitation'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  async execute(input: ClaimInvitationInput, options: ClaimInvitationOptions): Promise<Invitation> {
    const [invitationClaimed] = await this.invitationRepository.updateMany({ reader: options.reader,
      data: {
        accepted_at: this.clockService.now(),
        status: 'accepted',
        user_id: input.user_id,
      },
      where: (fields, { and, eq }) =>
        and(
          eq(fields.invitation_id, input.invitation_id),
          eq(fields.status, 'pending'),
        ),
    })

    if (!invitationClaimed) {
      throw new iamExceptions.invitationNotAcceptable()
    }

    this.publisherService.publish(InvitationClaimed, invitationClaimed)

    return invitationClaimed
  }
}
