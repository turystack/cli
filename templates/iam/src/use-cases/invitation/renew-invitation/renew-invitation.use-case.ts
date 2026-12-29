import { Inject, Injectable } from '@nestjs/common'

import { ConfigService } from '@turystack/nestjs-config'
import { ClockService } from '@turystack/nestjs-context'
import {
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'
// turystack:if invite_email || invite_whatsapp
import { NotificationService } from '@turystack/nestjs-notifications'
// turystack:end

// turystack:if invite_to_email && invite_to_phone
import { compact } from '@turystack/utils'

// turystack:end
import { iamExceptions } from '@/support/iam.exceptions.js'

// turystack:if invite_email || invite_whatsapp
import { invitationTopic } from '@/notifications/invitation.topic.js'
// turystack:end
import {
  Invitation,
  INVITATION_RELATIONS,
  InvitationRenewed,
} from '@/entities/invitation/index.js'
import type { RenewInvitationInput, RenewInvitationOptions } from '@/use-cases/invitation/renew-invitation/renew-invitation.types.js'

@Injectable()
export class RenewInvitationUseCase {
  constructor(
    @InjectRepository('iam_invitation')
    private readonly invitationRepository: Repository<'iam_invitation'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
// turystack:if invite_email || invite_whatsapp
    @Inject(NotificationService)
    private readonly notificationService: NotificationService,
// turystack:end
    @Inject(ConfigService)
    private readonly configService: ConfigService,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  @Transactional()
  async execute(input: RenewInvitationInput, options: RenewInvitationOptions) {
    const now = this.clockService.now()
    const invitation = await this.invitationRepository.findFirstOrThrow(
      { reader: options.reader,
        where: (fields, { and, eq }) =>
          and(
            eq(fields.invitation_id, input.invitation_id),
            eq(fields.organization_id, input.organization_id),
          ),
        with: {
          ...INVITATION_RELATIONS,
          organization: {
            columns: {
              name: true,
            },
          },
        },
      },
      () => new iamExceptions.invitationNotFound(),
    )

    const offered = Invitation.stillOffers(invitation.role)
    const roleWithinReach = Invitation.isWithinReach(invitation.role, input.actor)

    invitation.checkIfCanResend(offered, roleWithinReach)

    const anotherPending = await this.invitationRepository.exists({ reader: options.reader,
// turystack:if invite_to_email && invite_to_phone
      where: (fields, { and, eq, inArray, ne, or }) =>
// turystack:else
      where: (fields, { and, eq, ne }) =>
// turystack:end
        and(
          eq(fields.organization_id, invitation.organization_id),
// turystack:if invite_to_email && !invite_to_phone
          eq(fields.email, invitation.email),
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
          eq(fields.phone, invitation.phone),
// turystack:end
// turystack:if invite_to_email && invite_to_phone
          or(
            inArray(fields.email, compact([
              invitation.email,
            ])),
            inArray(fields.phone, compact([
              invitation.phone,
            ])),
          ),
// turystack:end
          eq(fields.status, 'pending'),
          ne(fields.invitation_id, invitation.invitation_id),
        ),
    })

    invitation.checkIfCanRenew(anotherPending)

    const token = Invitation.generateToken()
// turystack:if invite_proof && invite_email
    const emailProof = Invitation.generateToken()
// turystack:end
// turystack:if invite_proof && invite_whatsapp
    const phoneProof = Invitation.generateToken()
// turystack:end
    // Accepted or revoked since it was read: the offer stays closed.
    const [invitationRenewed] = await this.invitationRepository.updateMany({ reader: options.reader,
      data: {
// turystack:if invite_proof && invite_email
        email_proof_hash: Invitation.hashToken(emailProof),
// turystack:end
// turystack:if invite_proof && invite_to_email && !invite_email
        email_proof_hash: null,
// turystack:end
        expires_at: Invitation.expiryFrom(now),
// turystack:if invite_proof && invite_whatsapp
        phone_proof_hash: Invitation.hashToken(phoneProof),
// turystack:end
// turystack:if invite_proof && invite_to_phone && !invite_whatsapp
        phone_proof_hash: null,
// turystack:end
        status: 'pending',
        token_hash: Invitation.hashToken(token),
      },
      where: (fields, { and, eq }) =>
        and(
          eq(fields.invitation_id, invitation.invitation_id),
          eq(fields.status, invitation.status),
        ),
    })

    if (!invitationRenewed) {
      throw new iamExceptions.invitationClosed()
    }

    const identifier = eventIdentifier(invitationRenewed.invitation_id, invitationRenewed.updated_at)

    this.publisherService.publish(InvitationRenewed, {
      ...invitationRenewed,
      identifier,
    })

    const authAppUrl = String(this.configService.get('AUTH_APP_URL'))

// turystack:if invite_email && invite_proof
    const emailToken = Invitation.provedToken(token, emailProof)

// turystack:end
// turystack:if invite_email && !invite_proof
    this.notificationService.send(invitationTopic, {
      // The updated_at this renewal wrote: each resend mails again.
      identifier,
      payload: {
        link: Invitation.linkOf(authAppUrl, token),
        organization_name: invitation.organization?.name ?? '',
        token,
      },
      recipient_contacts: [
        {
          email: invitation.email,
          locale: input.locale,
        },
      ],
    })

// turystack:end
// turystack:if invite_email && invite_proof && invite_to_phone
    if (invitation.email !== null) {
      this.notificationService.send(invitationTopic, {
        // The updated_at this renewal wrote: each resend mails again.
        identifier,
        payload: {
          link: Invitation.linkOf(authAppUrl, emailToken),
          organization_name: invitation.organization?.name ?? '',
          token: emailToken,
        },
        recipient_contacts: [
          {
            email: invitation.email,
            locale: input.locale,
          },
        ],
      })
    }

// turystack:end
// turystack:if invite_email && invite_proof && !invite_to_phone
    this.notificationService.send(invitationTopic, {
      // The updated_at this renewal wrote: each resend mails again.
      identifier,
      payload: {
        link: Invitation.linkOf(authAppUrl, emailToken),
        organization_name: invitation.organization?.name ?? '',
        token: emailToken,
      },
      recipient_contacts: [
        {
          email: invitation.email,
          locale: input.locale,
        },
      ],
    })

// turystack:end
// turystack:if invite_whatsapp && invite_proof
    const phoneToken = Invitation.provedToken(token, phoneProof)

// turystack:end
// turystack:if invite_whatsapp && !invite_proof
    this.notificationService.send(invitationTopic, {
      // The updated_at this renewal wrote: each resend sends again.
      identifier: eventIdentifier(
        invitationRenewed.invitation_id,
        invitationRenewed.updated_at,
        'whatsapp',
      ),
      payload: {
        link: Invitation.linkOf(authAppUrl, token),
        organization_name: invitation.organization?.name ?? '',
        token,
      },
      recipient_contacts: [
        {
          locale: input.locale,
          phone: invitation.phone,
        },
      ],
    })

// turystack:end
// turystack:if invite_whatsapp && invite_proof && invite_to_email
    if (invitation.phone !== null) {
      this.notificationService.send(invitationTopic, {
        // The updated_at this renewal wrote: each resend sends again.
        identifier: eventIdentifier(
          invitationRenewed.invitation_id,
          invitationRenewed.updated_at,
          'whatsapp',
        ),
        payload: {
          link: Invitation.linkOf(authAppUrl, phoneToken),
          organization_name: invitation.organization?.name ?? '',
          token: phoneToken,
        },
        recipient_contacts: [
          {
            locale: input.locale,
            phone: invitation.phone,
          },
        ],
      })
    }

// turystack:end
// turystack:if invite_whatsapp && invite_proof && !invite_to_email
    this.notificationService.send(invitationTopic, {
      // The updated_at this renewal wrote: each resend sends again.
      identifier: eventIdentifier(
        invitationRenewed.invitation_id,
        invitationRenewed.updated_at,
        'whatsapp',
      ),
      payload: {
        link: Invitation.linkOf(authAppUrl, phoneToken),
        organization_name: invitation.organization?.name ?? '',
        token: phoneToken,
      },
      recipient_contacts: [
        {
          locale: input.locale,
          phone: invitation.phone,
        },
      ],
    })

// turystack:end
// turystack:if invite_link
    return {
      ...invitationRenewed.describe(invitation, now, roleWithinReach),
      link: Invitation.linkOf(authAppUrl, token),
    }
// turystack:else
    return invitationRenewed.describe(invitation, now, roleWithinReach)
// turystack:end
  }
}
