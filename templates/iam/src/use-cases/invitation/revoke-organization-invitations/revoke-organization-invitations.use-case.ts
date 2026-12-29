// turystack:file-if company
import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import {
  InvitationRevoked,
} from '@/entities/invitation/index.js'
import type { RevokeOrganizationInvitationsInput, RevokeOrganizationInvitationsOptions } from '@/use-cases/invitation/revoke-organization-invitations/revoke-organization-invitations.types.js'

@Injectable()
export class RevokeOrganizationInvitationsUseCase {
  constructor(
    @InjectRepository('iam_invitation')
    private readonly invitationRepository: Repository<'iam_invitation'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  async execute(input: RevokeOrganizationInvitationsInput, options: RevokeOrganizationInvitationsOptions): Promise<void> {
    const invitationsRevoked = await this.invitationRepository.updateMany({ reader: options.reader,
      data: {
        revoked_at: this.clockService.now(),
        status: 'revoked',
      },
      where: (fields, { and, eq }) =>
        and(
          eq(fields.organization_id, input.organization_id),
          eq(fields.status, 'pending'),
        ),
    })

    for (const invitation of invitationsRevoked) {
      this.publisherService.publish(InvitationRevoked, invitation)
    }
  }
}
