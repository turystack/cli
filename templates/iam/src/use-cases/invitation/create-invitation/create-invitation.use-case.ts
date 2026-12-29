import { Inject, Injectable } from '@nestjs/common'

import { ConfigService } from '@turystack/nestjs-config'
import { ClockService } from '@turystack/nestjs-context'
import { InjectRepository, type Repository } from '@turystack/nestjs-database'
// turystack:if invite_email || invite_whatsapp
import { eventIdentifier } from '@turystack/nestjs-events'
// turystack:end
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
  InvitationCreated,
} from '@/entities/invitation/index.js'
import { Role } from '@/entities/role/index.js'
// turystack:if invite_to_email
import { User } from '@/entities/user/index.js'
// turystack:end
import type { CreateInvitationInput, CreateInvitationOptions } from '@/use-cases/invitation/create-invitation/create-invitation.types.js'

@Injectable()
export class CreateInvitationUseCase {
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

  async execute(input: CreateInvitationInput, options: CreateInvitationOptions) {
// turystack:if invite_to_email && !invite_to_phone
    const email = User.normalizeEmail(input.email)
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
    const { phone } = input
// turystack:end
// turystack:if invite_to_email && invite_to_phone
    const email = input.email ? User.normalizeEmail(input.email) : null
    const phone = input.phone ?? null
// turystack:end
    const now = this.clockService.now()
    const organizationId = input.organization.organization_id

    Role.checkIfWithin(input.role.keys, input.actor)
    Invitation.checkIfCanInvite(input.already_member)

// turystack:if invite_to_phone
    // A lapsed offer no longer blocks a new one to the same contact.
// turystack:else
    // A lapsed offer no longer blocks a new one to the same address.
// turystack:end
    await this.invitationRepository.updateMany({ reader: options.reader,
      data: {
        status: 'expired',
      },
// turystack:if invite_to_email && invite_to_phone
      where: (fields, { and, eq, inArray, lte, or }) =>
// turystack:else
      where: (fields, { and, eq, lte }) =>
// turystack:end
        and(
          eq(fields.organization_id, organizationId),
// turystack:if invite_to_email && !invite_to_phone
          eq(fields.email, email),
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
          eq(fields.phone, phone),
// turystack:end
// turystack:if invite_to_email && invite_to_phone
          or(
            inArray(fields.email, compact([
              email,
            ])),
            inArray(fields.phone, compact([
              phone,
            ])),
          ),
// turystack:end
          eq(fields.status, 'pending'),
          lte(fields.expires_at, now),
        ),
    })

    const pending = await this.invitationRepository.exists({ reader: options.reader,
// turystack:if invite_to_email && invite_to_phone
      where: (fields, { and, eq, inArray, or }) =>
// turystack:else
      where: (fields, { and, eq }) =>
// turystack:end
        and(
          eq(fields.organization_id, organizationId),
// turystack:if invite_to_email && !invite_to_phone
          eq(fields.email, email),
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
          eq(fields.phone, phone),
// turystack:end
// turystack:if invite_to_email && invite_to_phone
          or(
            inArray(fields.email, compact([
              email,
            ])),
            inArray(fields.phone, compact([
              phone,
            ])),
          ),
// turystack:end
          eq(fields.status, 'pending'),
        ),
    })

    if (pending) {
      throw new iamExceptions.invitationPending()
    }

    const token = Invitation.generateToken()
// turystack:if invite_proof && invite_email
    const emailProof = Invitation.generateToken()
// turystack:end
// turystack:if invite_proof && invite_whatsapp
    const phoneProof = Invitation.generateToken()
// turystack:end
    const invitationCreated = await this.invitationRepository.insert({
// turystack:if invite_to_email
      email,
// turystack:end
// turystack:if invite_proof && invite_email
      email_proof_hash: Invitation.hashToken(emailProof),
// turystack:end
      expires_at: Invitation.expiryFrom(now),
      organization_id: organizationId,
// turystack:if invite_to_phone
      phone,
// turystack:end
// turystack:if invite_proof && invite_whatsapp
      phone_proof_hash: Invitation.hashToken(phoneProof),
// turystack:end
      role_id: input.role.role_id,
      status: 'pending',
      token_hash: Invitation.hashToken(token),
      user_id: null,
// turystack:if workspaces
      workspace_id: input.workspace?.workspace_id ?? null,
// turystack:end
    }, { reader: options.reader })

    this.publisherService.publish(InvitationCreated, invitationCreated)

    const authAppUrl = String(this.configService.get('AUTH_APP_URL'))

// turystack:if invite_email && invite_proof
    const emailToken = Invitation.provedToken(token, emailProof)

// turystack:end
// turystack:if invite_email && !invite_proof
    this.notificationService.send(invitationTopic, {
      // With updated_at, which a resend moves, so a resend mails again.
      identifier: eventIdentifier(
        invitationCreated.invitation_id,
        invitationCreated.updated_at,
      ),
      payload: {
        link: Invitation.linkOf(authAppUrl, token),
        organization_name: input.organization.name,
        token,
      },
      recipient_contacts: [
        {
          email,
          locale: input.locale,
        },
      ],
    })

// turystack:end
// turystack:if invite_email && invite_proof && invite_to_phone
    if (email !== null) {
      this.notificationService.send(invitationTopic, {
        // With updated_at, which a resend moves, so a resend mails again.
        identifier: eventIdentifier(
          invitationCreated.invitation_id,
          invitationCreated.updated_at,
        ),
        payload: {
          link: Invitation.linkOf(authAppUrl, emailToken),
          organization_name: input.organization.name,
          token: emailToken,
        },
        recipient_contacts: [
          {
            email,
            locale: input.locale,
          },
        ],
      })
    }

// turystack:end
// turystack:if invite_email && invite_proof && !invite_to_phone
    this.notificationService.send(invitationTopic, {
      // With updated_at, which a resend moves, so a resend mails again.
      identifier: eventIdentifier(
        invitationCreated.invitation_id,
        invitationCreated.updated_at,
      ),
      payload: {
        link: Invitation.linkOf(authAppUrl, emailToken),
        organization_name: input.organization.name,
        token: emailToken,
      },
      recipient_contacts: [
        {
          email,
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
      // With updated_at, which a resend moves, so a resend sends again.
      identifier: eventIdentifier(
        invitationCreated.invitation_id,
        invitationCreated.updated_at,
        'whatsapp',
      ),
      payload: {
        link: Invitation.linkOf(authAppUrl, token),
        organization_name: input.organization.name,
        token,
      },
      recipient_contacts: [
        {
          locale: input.locale,
          phone,
        },
      ],
    })

// turystack:end
// turystack:if invite_whatsapp && invite_proof && invite_to_email
    if (phone !== null) {
      this.notificationService.send(invitationTopic, {
        // With updated_at, which a resend moves, so a resend sends again.
        identifier: eventIdentifier(
          invitationCreated.invitation_id,
          invitationCreated.updated_at,
          'whatsapp',
        ),
        payload: {
          link: Invitation.linkOf(authAppUrl, phoneToken),
          organization_name: input.organization.name,
          token: phoneToken,
        },
        recipient_contacts: [
          {
            locale: input.locale,
            phone,
          },
        ],
      })
    }

// turystack:end
// turystack:if invite_whatsapp && invite_proof && !invite_to_email
    this.notificationService.send(invitationTopic, {
      // With updated_at, which a resend moves, so a resend sends again.
      identifier: eventIdentifier(
        invitationCreated.invitation_id,
        invitationCreated.updated_at,
        'whatsapp',
      ),
      payload: {
        link: Invitation.linkOf(authAppUrl, phoneToken),
        organization_name: input.organization.name,
        token: phoneToken,
      },
      recipient_contacts: [
        {
          locale: input.locale,
          phone,
        },
      ],
    })

// turystack:end
// turystack:if invite_link
    return {
      ...invitationCreated.describe(input, now, true),
      link: Invitation.linkOf(authAppUrl, token),
    }
// turystack:else
    return invitationCreated.describe(input, now, true)
// turystack:end
  }
}
