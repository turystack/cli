import { accessExceptions, iamExceptions } from '__SCOPE__/iam'
import { z } from 'zod'

// turystack:if sign_in_code || sign_up_phone_code && sign_in_social && open_sign_up
import { OtpCodeSchema } from '@turystack/fields'
// turystack:end
// turystack:if sign_in_password || sign_in_code || sign_in_social
// turystack:end
import {
  nextActionResponseSchema,
  transactionSchema,
} from '@turystack/nestjs-oauth/contract'
// turystack:if sign_in_social || code_request
import { defineRoute, failure } from '@turystack/nestjs-server/contract'
// turystack:else
import { defineRoute } from '@turystack/nestjs-server/contract'
// turystack:end

// turystack:if code_request
import { otpPurposeSchema } from '__SCOPE__/iam'
// turystack:end
// turystack:if sign_in_social && open_sign_up
import { userSocialIdentityProviderSchema, userTimeZoneSchema } from '__SCOPE__/iam'
// turystack:end
// turystack:if sign_in_social && !open_sign_up
import { userSocialIdentityProviderSchema } from '__SCOPE__/iam'
// turystack:end
// turystack:if !phone_proof && code_request || !phone_proof && sign_in_password || phone_required && sign_in_social && open_sign_up
import { userSchema } from '__SCOPE__/iam'
// turystack:end
// turystack:if phone_proof && code_request || phone_proof && sign_in_password
import { userIdentifierSchema } from '__SCOPE__/iam'
// turystack:end

// turystack:if sign_in_password
export const signInBody = z
  .object({
// turystack:if phone_proof
    identifier: userIdentifierSchema,
// turystack:else
    email: userSchema.shape.email.meta({
      description: 'Sign-in address',
      example: 'ana@acme.com.br',
    }),
// turystack:end
    password: z.string().min(1).meta({
      description: 'Password',
      example: 'Sup3r-Secret-Passw0rd!',
    }),
  })
  .extend(transactionSchema.shape)
  .strict()

// turystack:end
// turystack:if sign_in_code
export const codeBody = z
  .object({
    code: OtpCodeSchema().meta({
      description: 'One-time code',
      example: '482913',
    }),
// turystack:if phone_proof
    identifier: userIdentifierSchema,
// turystack:else
    email: userSchema.shape.email.meta({
      description: 'Sign-in address',
      example: 'ana@acme.com.br',
    }),
// turystack:end
  })
  .extend(transactionSchema.shape)
  .strict()

// turystack:end
// turystack:if code_request
export const requestCodeBody = z
  .object({
// turystack:if phone_proof
    identifier: userIdentifierSchema,
// turystack:else
    email: userSchema.shape.email.meta({
      description: 'Sign-in address',
      example: 'ana@acme.com.br',
    }),
// turystack:end
    purpose: otpPurposeSchema
      .extract([
// turystack:if sign_in_password
        'password_reset',
// turystack:end
// turystack:if sign_in_code
        'sign_in',
// turystack:end
// turystack:if sign_up_code
        'sign_up',
// turystack:end
      ])
      .meta({
        description: 'What the code is for',
        example: '__CODE_PURPOSE__',
      }),
  })
// turystack:if sign_up_code
  .extend(transactionSchema.shape)
// turystack:end
  .strict()

// turystack:end
// turystack:if sign_in_social
export const socialBody = transactionSchema
  .extend({
    id_token: z.string().min(1).meta({
// turystack:if sign_in_facebook
      description: 'ID token; Facebook: the user access token',
// turystack:else
      description: 'ID token of the provider',
// turystack:end
      example: 'eyJhbGciOiJSUzI1NiJ9.e30.c2lnbmF0dXJl',
    }),
// turystack:if phone_required && open_sign_up
    phone: userSchema.shape.phone.optional().meta({
      description: 'E.164 number of whoever opens an account',
      example: '+5511998877665',
    }),
// turystack:end
// turystack:if sign_up_phone_code && open_sign_up
    phone_code: OtpCodeSchema().optional().meta({
      description: 'Code sent to the number',
      example: '482913',
    }),
// turystack:end
    provider: userSocialIdentityProviderSchema,
// turystack:if company && open_sign_up && sign_in_social
    sign_up: z.boolean().optional().meta({
      description: 'Founds an organization for an account that has none',
      example: true,
    }),
// turystack:end
// turystack:if open_sign_up
    time_zone: userTimeZoneSchema.optional().catch(undefined),
// turystack:end
  })
  .strict()

// turystack:end
// turystack:if company && open_sign_up && sign_in_social || company && sign_up_email_code || company && sign_up_form && sign_up_phone_code
export const signUpResponse = nextActionResponseSchema.extend({
  account_existed: z.boolean().meta({
    description: 'Whether the person already had an account',
    example: false,
  }),
})

export const SIGNED_UP = {
  ...SIGNED_IN,
  account_existed: false,
}

// turystack:end
export const sessionAuthRoutes = [
// turystack:if sign_in_password
  defineRoute({
    audience: 'auth',
    body: signInBody,
    description:
// turystack:if phone_proof
      'Signs in with a proved contact and a password, and completes the pending authorization.',
// turystack:else
      'Signs in with an email and a password, and completes the pending authorization.',
// turystack:end
    exceptions: [
      iamExceptions.invalidCredentials,
      accessExceptions.forbidden,
    ],
    method: 'POST',
    mocks: {
      default: SIGNED_IN,
      denied: iamExceptions.invalidCredentials,
      error: EXPIRED,
    },
    operationId: 'signIn',
    path: 'sign-in',
    response: nextActionResponseSchema,
    summary: 'Sign In With Password',
    tag: 'Session',
  }),
// turystack:end
// turystack:if code_request
  defineRoute({
    audience: 'auth',
    body: requestCodeBody,
    description:
// turystack:if phone_proof
      'Sends a one-time code to the contact, if it belongs to an account.',
// turystack:else
      'Sends a one-time code to the address, if it belongs to an account.',
// turystack:end
    exceptions: [
      iamExceptions.otpLimitExceeded,
    ],
    method: 'POST',
    mocks: {
      error: failure(
        400,
        'validation.invalid_payload',
// turystack:if phone_proof
        'Informe um contato válido.',
// turystack:else
        'Informe um e-mail válido.',
// turystack:end
      ),
      rate_limited: iamExceptions.otpLimitExceeded,
    },
    operationId: 'sendCode',
    path: 'code',
    response: requestCodeResponse,
    summary: 'Send Code',
    tag: 'Session',
  }),
// turystack:end
// turystack:if sign_in_code
  defineRoute({
    audience: 'auth',
    body: codeBody,
    description:
      'Signs in with a one-time code, and completes the pending authorization.',
    exceptions: [
      iamExceptions.invalidCode,
      accessExceptions.forbidden,
    ],
    method: 'POST',
    mocks: {
      default: SIGNED_IN,
      denied: iamExceptions.invalidCode,
      error: EXPIRED,
    },
    operationId: 'signInWithCode',
    path: 'sign-in-with-code',
    response: nextActionResponseSchema,
    summary: 'Sign In With Code',
    tag: 'Session',
  }),
// turystack:end
// turystack:if sign_in_social
  defineRoute({
    audience: 'auth',
    body: socialBody,
    description:
      "Verifies a provider's ID token and completes the pending authorization.",
    exceptions: [
      accessExceptions.forbidden,
// turystack:if open_sign_up
// turystack:if email_required
      iamExceptions.providerEmailUnverified,
// turystack:end
// turystack:if phone_required
      iamExceptions.phoneRequired,
// turystack:end
// turystack:if sign_up_phone_code
      iamExceptions.alreadyRegistered,
      iamExceptions.verificationFailed,
// turystack:end
// turystack:if phone_required && !phone_proof
      iamExceptions.phoneTaken,
// turystack:end
// turystack:else
      iamExceptions.signUpClosed,
// turystack:end
    ],
    method: 'POST',
    mocks: {
// turystack:if company && open_sign_up && sign_in_social
      default: SIGNED_UP,
// turystack:else
      default: SIGNED_IN,
// turystack:end
      denied: failure(
        401,
        'social_auth.unauthorized',
        'Não foi possível confirmar sua conta no provedor.',
      ),
      error: EXPIRED,
// turystack:if open_sign_up
// turystack:if phone_required
      phone_required: iamExceptions.phoneRequired,
// turystack:end
// turystack:if email_required
      unverified_email: iamExceptions.providerEmailUnverified,
// turystack:end
// turystack:else
      sign_up_closed: iamExceptions.signUpClosed,
// turystack:end
    },
    operationId: 'signInWithProvider',
    path: 'social',
// turystack:if company && open_sign_up && sign_in_social
    response: signUpResponse,
// turystack:else
    response: nextActionResponseSchema,
// turystack:end
    summary: 'Sign In With Social Provider',
    tag: 'Session',
  }),
// turystack:end
]

// turystack:if sign_in_code
export type CodeBody = z.infer<typeof codeBody>
// turystack:end
// turystack:if code_request
export type RequestCodeBody = z.infer<typeof requestCodeBody>
// turystack:end
// turystack:if sign_in_password
export type SignInBody = z.infer<typeof signInBody>
// turystack:end
// turystack:if sign_in_social
export type SocialBody = z.infer<typeof socialBody>
// turystack:end
// turystack:if company && open_sign_up && sign_in_social || company && sign_up_email_code || company && sign_up_form && sign_up_phone_code
export type SignUpResponse = z.infer<typeof signUpResponse>
// turystack:end
