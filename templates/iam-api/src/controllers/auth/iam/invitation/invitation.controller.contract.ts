import {
  iamExceptions,
  invitationTokenSchema,
} from '__SCOPE__/iam'
import { z } from 'zod'

// turystack:if invitation_code || sign_up_phone_code || invitation_email_code || invite_link
import { OtpCodeSchema } from '@turystack/fields'
// turystack:end
// turystack:if sign_in_password
import { PasswordSchema } from '@turystack/fields'
// turystack:end
import {
  nextActionResponseSchema,
  transactionSchema,
} from '@turystack/nestjs-oauth/contract'
// turystack:if sign_in_social
import { defineRoute, failure } from '@turystack/nestjs-server/contract'
// turystack:else
import { defineRoute } from '@turystack/nestjs-server/contract'
// turystack:end

import { CONSOLE_CALLBACK } from '@/controllers/auth/iam/session/session.controller.contract.js'
import { invitationSchema } from '__SCOPE__/iam'
import { organizationSchema } from '__SCOPE__/iam'
import { roleSchema } from '__SCOPE__/iam'
import { userTimeZoneSchema } from '__SCOPE__/iam'
// turystack:if account_form || phone_required || invitation_email
import { userSchema } from '__SCOPE__/iam'
// turystack:end
// turystack:if sign_in_social
import { userSocialIdentityProviderSchema } from '__SCOPE__/iam'
// turystack:end
// turystack:if invite_link
import { otpDispatchSchema } from '__SCOPE__/iam'
// turystack:end
// turystack:if invitation_identifier
import { userIdentifierSchema } from '__SCOPE__/iam'
// turystack:end
// turystack:if workspaces
import { workspaceSchema } from '__SCOPE__/iam'
// turystack:end

export const invitationTokenHeaders = z.object({
  'invitation-token': invitationTokenSchema,
})

export const invitationPreviewResponse = z
  .object({
// turystack:if invite_link
    destination: z.string().nullable().meta({
      description: 'Masked contact the code goes to; null once proved',
      example: 'b•••@acme.com.br',
    }),
// turystack:end
// turystack:if invite_to_email && !invite_proof
    email: invitationSchema.shape.email.meta({
      description: 'Address invited',
      example: 'bia@acme.com.br',
    }),
// turystack:end
// turystack:if invite_to_email && invite_proof
    email: invitationSchema.shape.email.nullable().meta({
      description: 'Address invited, when this link proves it',
      example: 'bia@acme.com.br',
    }),
// turystack:end
// turystack:if invite_to_phone && !invite_proof
    phone: invitationSchema.shape.phone.meta({
      description: 'Number invited',
      example: '+5511998877665',
    }),
// turystack:end
// turystack:if invite_to_phone && invite_proof
    phone: invitationSchema.shape.phone.nullable().meta({
      description: 'Number invited, when this link proves it',
      example: '+5511998877665',
    }),
// turystack:end
    organization: organizationSchema.pick({
      kind: true,
      name: true,
    }),
    role: roleSchema.pick({
      key: true,
      name: true,
    }),
// turystack:if workspaces
    workspace: workspaceSchema
      .pick({
        name: true,
      })
      .nullable(),
// turystack:end
    expires_at: invitationSchema.shape.expires_at.meta({
      description: 'When the offer lapses',
      example: '2026-09-14T09:41:33.000Z',
    }),
  })
  .meta({
    id: 'InvitationPreview',
  })

export const acceptInvitationBody = transactionSchema
  .extend({
// turystack:if invitation_code
    code: OtpCodeSchema().optional().meta({
      description: 'Sign-in code, for an account already held',
      example: '482913',
    }),
// turystack:end
// turystack:if invitation_email
    email: userSchema.shape.email.optional().meta({
      description: 'Address, for a new account invited by phone',
      example: 'bia@acme.com.br',
    }),
// turystack:end
// turystack:if invitation_email_code
    email_code: OtpCodeSchema().optional().meta({
      description: 'Code sent to the address',
      example: '482913',
    }),
// turystack:end
// turystack:if invitation_identifier
    identifier: userIdentifierSchema.optional().meta({
      description: 'Address or number of an account already held',
      example: '+5511998877665',
    }),
// turystack:end
// turystack:if account_form && sign_in_social
    id_token: z.string().min(1).optional().meta({
      description: 'ID token of the provider, instead of the form',
      example: 'eyJhbGciOiJSUzI1NiJ9.e30.c2lnbmF0dXJl',
    }),
// turystack:end
// turystack:if !account_form
    id_token: z.string().min(1).meta({
// turystack:if sign_in_facebook
      description: 'ID token; Facebook: the user access token',
// turystack:else
      description: 'ID token of the provider',
// turystack:end
      example: 'eyJhbGciOiJSUzI1NiJ9.e30.c2lnbmF0dXJl',
    }),
// turystack:end
// turystack:if account_form
    name: userSchema.shape.name.optional().meta({
      description: 'Display name, for a new account',
      example: 'Bia Souza',
    }),
// turystack:end
// turystack:if sign_in_password
    password: PasswordSchema().optional().meta({
      description: 'Password; a new one, or the account’s',
      example: 'Sup3r-Secret-Passw0rd!',
    }),
// turystack:end
// turystack:if phone_required
    phone: userSchema.shape.phone.optional().meta({
      description: 'E.164 number, for a new account',
      example: '+5511998877665',
    }),
// turystack:end
// turystack:if sign_up_phone_code
    phone_code: OtpCodeSchema().optional().meta({
      description: 'Code sent to the number',
      example: '482913',
    }),
// turystack:end
// turystack:if account_form && sign_in_social
    provider: userSocialIdentityProviderSchema.optional(),
// turystack:end
// turystack:if !account_form
    provider: userSocialIdentityProviderSchema,
// turystack:end
    time_zone: userTimeZoneSchema.optional().catch(undefined),
    token: invitationTokenSchema,
  })
  .strict()
// turystack:if account_form && sign_in_social
  .refine(
    (body) => (body.id_token === undefined) === (body.provider === undefined),
    {
      message: 'provider and id_token go together',
      path: [
        'provider',
      ],
    },
  )
// turystack:if sign_in_password
  .refine(
    (body) => !(body.provider && body.password),
    {
      message: 'a provider goes without a password',
      path: [
        'password',
      ],
    },
  )
// turystack:end
// turystack:if invitation_code
  .refine((body) => body.provider === undefined || body.code === undefined, {
    message: 'a provider goes without a code',
    path: [
      'code',
    ],
  })
// turystack:end
// turystack:end

// turystack:if invite_link
export const sendInvitationCodeBody = z
  .object({
    token: invitationTokenSchema,
  })
  .strict()

export const sendInvitationCodeResponse = otpDispatchSchema

export const verifyInvitationBody = z
  .object({
    code: OtpCodeSchema().meta({
      description: 'Code sent to the invited contact',
      example: '482913',
    }),
    token: invitationTokenSchema,
  })
  .strict()

export const verifyInvitationResponse = z
  .object({
    invitation_token: invitationTokenSchema.meta({
      description: 'Token that proves the contact; use it from now on',
      example: 'k3Jf9xQ2….p7Lm4rT8…',
    }),
  })
  .meta({
    id: 'VerifiedInvitation',
  })

// turystack:end
const NOT_ACCEPTABLE = iamExceptions.invitationNotAcceptable

export const invitationAuthRoutes = [
  defineRoute({
    audience: 'auth',
    description: 'The invitation the link opens, read before signing in.',
    exceptions: [
      iamExceptions.invitationNotAcceptable,
    ],
    headers: invitationTokenHeaders,
    method: 'GET',
    mocks: {
      default: {
// turystack:if invite_link
        destination: null,
// turystack:end
// turystack:if invite_to_email
        email: 'bia@acme.com.br',
// turystack:end
        expires_at: new Date('2026-09-14T09:41:33.000Z'),
// turystack:if invite_to_phone && !invite_to_email
        phone: '+5511998877665',
// turystack:end
// turystack:if invite_to_phone && invite_to_email
        phone: null,
// turystack:end
        organization: {
          kind: 'customer' as const,
          name: 'Acme Viagens',
        },
        role: {
          key: 'member',
          name: 'Member',
        },
// turystack:if workspaces
        workspace: null,
// turystack:end
      },
      error: NOT_ACCEPTABLE,
// turystack:if invite_link
      unproved: {
// turystack:if invite_to_email
        destination: 'b•••@acme.com.br',
        email: null,
// turystack:else
        destination: '•••• 7665',
// turystack:end
        expires_at: new Date('2026-09-14T09:41:33.000Z'),
        organization: {
          kind: 'customer' as const,
          name: 'Acme Viagens',
        },
// turystack:if invite_to_phone
        phone: null,
// turystack:end
        role: {
          key: 'member',
          name: 'Member',
        },
// turystack:if workspaces
        workspace: null,
// turystack:end
      },
// turystack:end
    },
    operationId: 'getInvitation',
    path: 'invitations',
    response: invitationPreviewResponse,
    summary: 'Get Invitation',
    tag: 'Invitation',
  }),
  defineRoute({
    audience: 'auth',
    body: acceptInvitationBody,
    description: 'Accepts an invitation and completes the pending authorization.',
    exceptions: [
// turystack:if sign_in_password || sign_in_social
      iamExceptions.invalidCredentials,
// turystack:end
// turystack:if invitation_code
      iamExceptions.invalidCode,
// turystack:end
      iamExceptions.invitationNotAcceptable,
// turystack:if invite_link
      iamExceptions.invitationContactUnproved,
// turystack:end
// turystack:if sign_in_social && email_required
      iamExceptions.providerEmailUnverified,
// turystack:end
// turystack:if sign_in_social && phone_required && invite_to_email
      iamExceptions.phoneRequired,
// turystack:end
// turystack:if sign_up_phone_code || invitation_email
      iamExceptions.alreadyRegistered,
// turystack:end
// turystack:if sign_up_phone_code || invitation_email_code
      iamExceptions.verificationFailed,
// turystack:end
// turystack:if phone_required && !phone_proof
      iamExceptions.phoneTaken,
// turystack:end
    ],
    impact: 'none',
    method: 'POST',
    mocks: {
      default: {
        next_action: {
          type: 'redirect' as const,
          url: `${CONSOLE_CALLBACK}?code=design`,
        },
      },
// turystack:if sign_in_password || sign_in_social
      denied: iamExceptions.invalidCredentials,
// turystack:else
      denied: iamExceptions.invalidCode,
// turystack:end
      error: NOT_ACCEPTABLE,
      existing: {
        next_action: {
          type: 'redirect' as const,
          url: `${CONSOLE_CALLBACK}?code=design`,
        },
      },
// turystack:if sign_in_social && phone_required && invite_to_email
      phone_required: iamExceptions.phoneRequired,
// turystack:end
// turystack:if sign_in_social
      provider_refused: failure(
        401,
        'social_auth.unauthorized',
        'Não foi possível confirmar sua conta no provedor.',
      ),
// turystack:end
    },
    operationId: 'acceptInvitation',
    path: 'invitation:accept',
    response: nextActionResponseSchema,
    status: 200,
    summary: 'Accept Invitation',
    tag: 'Invitation',
  }),
// turystack:if invite_link
  defineRoute({
    audience: 'auth',
    body: sendInvitationCodeBody,
    description: 'Sends a one-time code to the invited contact.',
    exceptions: [
      iamExceptions.invitationNotAcceptable,
      iamExceptions.otpLimitExceeded,
    ],
    impact: 'none',
    method: 'POST',
    mocks: {
      default: {
// turystack:if invite_to_email
        channel: 'email' as const,
        destination: 'b•••@acme.com.br',
// turystack:else
        channel: 'whatsapp' as const,
        destination: '•••• 7665',
// turystack:end
        expires_at: new Date('2026-09-07T09:51:33.000Z'),
        resend_available_at: new Date('2026-09-07T09:42:33.000Z'),
      },
      error: NOT_ACCEPTABLE,
      rate_limited: iamExceptions.otpLimitExceeded,
    },
    operationId: 'sendInvitationCode',
    path: 'invitation:send-code',
    response: sendInvitationCodeResponse,
    status: 200,
    summary: 'Send Invitation Code',
    tag: 'Invitation',
  }),
  defineRoute({
    audience: 'auth',
    body: verifyInvitationBody,
    description: 'Proves the invited contact with the code sent to it.',
    exceptions: [
      iamExceptions.invitationNotAcceptable,
      iamExceptions.verificationFailed,
    ],
    impact: 'none',
    method: 'POST',
    mocks: {
      default: {
        invitation_token: 'k3Jf9xQ2.p7Lm4rT8',
      },
      denied: iamExceptions.verificationFailed,
      error: NOT_ACCEPTABLE,
    },
    operationId: 'verifyInvitation',
    path: 'invitation:verify',
    response: verifyInvitationResponse,
    status: 200,
    summary: 'Verify Invitation',
    tag: 'Invitation',
  }),
// turystack:end
]

export type AcceptInvitationBody = z.infer<typeof acceptInvitationBody>
export type InvitationPreviewResponse = z.infer<
  typeof invitationPreviewResponse
>
// turystack:if invite_link
export type SendInvitationCodeBody = z.infer<typeof sendInvitationCodeBody>
export type SendInvitationCodeResponse = z.infer<typeof sendInvitationCodeResponse>
export type VerifyInvitationBody = z.infer<typeof verifyInvitationBody>
export type VerifyInvitationResponse = z.infer<typeof verifyInvitationResponse>
// turystack:end
