// turystack:file-if company_invite_only
import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import type {
  VerifyNoPendingInvitationInput,
  VerifyNoPendingInvitationOptions,
} from '@/use-cases/invitation/verify-no-pending-invitation/verify-no-pending-invitation.types.js'

@Injectable()
export class VerifyNoPendingInvitationUseCase {
  constructor(
    @InjectRepository('iam_invitation')
    private readonly invitationRepository: Repository<'iam_invitation'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
  ) {}

  async execute(
    input: VerifyNoPendingInvitationInput,
    options: VerifyNoPendingInvitationOptions,
  ): Promise<void> {
    const now = this.clockService.now()
    const pending = await this.invitationRepository.exists({
      reader: options.reader,
      where: (fields, { and, eq, gt, ne }) =>
        and(
          eq(fields.organization_id, input.organization_id),
          eq(fields.status, 'pending'),
          gt(fields.expires_at, now),
          input.except_invitation_id === undefined
            ? undefined
            : ne(fields.invitation_id, input.except_invitation_id),
        ),
    })

    if (pending) {
      throw new iamExceptions.invitationPending()
    }
  }
}
