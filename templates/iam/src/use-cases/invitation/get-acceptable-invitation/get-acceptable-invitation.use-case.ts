import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { Invitation } from '@/entities/invitation/index.js'
import type { GetAcceptableInvitationInput, GetAcceptableInvitationOptions } from '@/use-cases/invitation/get-acceptable-invitation/get-acceptable-invitation.types.js'

@Injectable()
export class GetAcceptableInvitationUseCase {
  constructor(
    @InjectRepository('iam_invitation')
    private readonly invitationRepository: Repository<'iam_invitation'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
  ) {}

  async execute(input: GetAcceptableInvitationInput, options: GetAcceptableInvitationOptions) {
    const invitation = await this.invitationRepository.findFirstOrThrow(
      { lock: options.lock,
        reader: options.reader,
        where: (fields, { eq }) =>
          eq(fields.token_hash, Invitation.hashToken(input.token)),
        with: {
          organization: {
            columns: {
              kind: true,
              name: true,
            },
          },
          role: {
            columns: {
              key: true,
              name: true,
            },
          },
// turystack:if workspaces
          workspace: {
            columns: {
              name: true,
            },
          },
// turystack:end
        },
      },
      () => new iamExceptions.invitationNotAcceptable(),
    )

    invitation.checkIfAcceptable(this.clockService.now())

    return invitation
  }
}
