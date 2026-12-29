// turystack:file-if workspaces
import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import {
  InvitationRevoked,
} from '@/entities/invitation/index.js'
import type { RevokeWorkspaceInvitationsInput, RevokeWorkspaceInvitationsOptions } from '@/use-cases/invitation/revoke-workspace-invitations/revoke-workspace-invitations.types.js'

@Injectable()
export class RevokeWorkspaceInvitationsUseCase {
  constructor(
    @InjectRepository('iam_invitation')
    private readonly invitationRepository: Repository<'iam_invitation'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  async execute(input: RevokeWorkspaceInvitationsInput, options: RevokeWorkspaceInvitationsOptions): Promise<void> {
    const invitationsRevoked = await this.invitationRepository.updateMany({ reader: options.reader,
      data: {
        revoked_at: this.clockService.now(),
        status: 'revoked',
      },
      where: (fields, { and, eq }) =>
        and(
          eq(fields.workspace_id, input.workspace_id),
          eq(fields.status, 'pending'),
        ),
    })

    for (const invitation of invitationsRevoked) {
      this.publisherService.publish(InvitationRevoked, invitation)
    }
  }
}
