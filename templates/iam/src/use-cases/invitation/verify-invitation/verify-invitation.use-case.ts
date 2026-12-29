// turystack:file-if invite_link
import { Inject, Injectable } from '@nestjs/common'

import {
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { Invitation, InvitationVerified } from '@/entities/invitation/index.js'
// turystack:if invite_to_email && invite_to_phone
import { User } from '@/entities/user/index.js'
// turystack:end
import type { VerifyInvitationInput, VerifyInvitationOptions } from '@/use-cases/invitation/verify-invitation/verify-invitation.types.js'

// Whoever typed the code sent to the contact goes on with a link that proves it, as if it had arrived there.
@Injectable()
export class VerifyInvitationUseCase {
  constructor(
    @InjectRepository('iam_invitation')
    private readonly invitationRepository: Repository<'iam_invitation'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  @Transactional()
  async execute(input: VerifyInvitationInput, options: VerifyInvitationOptions) {
    const proof = Invitation.generateToken()
    const proofHash = Invitation.hashToken(proof)
// turystack:if invite_to_email && invite_to_phone
    const provesEmail = User.isEmail(input.contact)
// turystack:end
    const [invitationVerified] = await this.invitationRepository.updateMany({ reader: options.reader,
// turystack:if invite_to_email && invite_to_phone
      data: provesEmail
        ? {
            email_proof_hash: proofHash,
          }
        : {
            phone_proof_hash: proofHash,
          },
// turystack:end
// turystack:if invite_to_email && !invite_to_phone
      data: {
        email_proof_hash: proofHash,
      },
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
      data: {
        phone_proof_hash: proofHash,
      },
// turystack:end
      where: (fields, { and, eq }) =>
        and(
          eq(fields.invitation_id, input.invitation_id),
          eq(fields.token_hash, Invitation.hashToken(input.token)),
          eq(fields.status, 'pending'),
        ),
    })

    if (!invitationVerified) {
      throw new iamExceptions.invitationNotAcceptable()
    }

    this.publisherService.publish(InvitationVerified, {
      ...invitationVerified,
      identifier: eventIdentifier(
        invitationVerified.invitation_id,
        invitationVerified.updated_at,
      ),
    })

    return {
      invitation_token: Invitation.provedToken(input.token, proof),
    }
  }
}
