import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { Invitation, INVITATION_RELATIONS } from '@/entities/invitation/index.js'
import type { GetInvitationInput, GetInvitationOptions } from '@/use-cases/invitation/get-invitation/get-invitation.types.js'

@Injectable()
export class GetInvitationUseCase {
  constructor(
    @InjectRepository('iam_invitation')
    private readonly invitationRepository: Repository<'iam_invitation'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
  ) {}

  async execute(input: GetInvitationInput, options: GetInvitationOptions) {
    const invitation = await this.invitationRepository.findFirstOrThrow(
      { lock: options.lock,
        reader: options.reader,
        where: (fields, { and, eq }) =>
          and(
            eq(fields.invitation_id, input.invitation_id),
            eq(fields.organization_id, input.organization_id),
          ),
        with: INVITATION_RELATIONS,
      },
      () => new iamExceptions.invitationNotFound(),
    )

    return invitation.describe(
      invitation,
      this.clockService.now(),
      Invitation.isWithinReach(invitation.role, input.actor),
    )
  }
}
