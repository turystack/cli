// turystack:file-if sign_up_form
import { iamExceptions } from '__SCOPE__/iam'
import { z } from 'zod'

import { RequiredStringSchema } from '@turystack/fields'
// turystack:if sign_in_password
import { PasswordSchema } from '@turystack/fields'
// turystack:end
// turystack:if sign_up_email_code || sign_up_phone_code
import { OtpCodeSchema } from '@turystack/fields'
// turystack:end
// turystack:if sign_up_email_code || sign_up_phone_code
import { transactionSchema } from '@turystack/nestjs-oauth/contract'
// turystack:else
import {
  nextActionResponseSchema,
  transactionSchema,
} from '@turystack/nestjs-oauth/contract'
// turystack:end
import { defineRoute, failure } from '@turystack/nestjs-server/contract'

// turystack:if sign_up_email_code || sign_up_phone_code
import { SIGNED_UP, signUpResponse } from '@/controllers/auth/iam/session/session.controller.contract.js'
// turystack:else
import { SIGNED_IN } from '@/controllers/auth/iam/session/session.controller.contract.js'
// turystack:end
import { userTimeZoneSchema } from '__SCOPE__/iam'
import { userSchema } from '__SCOPE__/iam'

export const signUpBody = z
  .object({
// turystack:if email_required
    email: userSchema.shape.email.meta({
      description: 'Sign-in address',
      example: 'ana@acme.com.br',
    }),
// turystack:end
// turystack:if sign_up_email_code
    email_code: OtpCodeSchema().meta({
      description: 'Code sent to the address',
      example: '482913',
    }),
// turystack:end
    name: userSchema.shape.name.meta({
      description: 'Display name',
      example: 'Ana Ribeiro',
    }),
    organization_name: RequiredStringSchema({
      max: 120,
    }).meta({
      description: 'Organization the account founds',
      example: 'Acme Viagens',
    }),
// turystack:if sign_in_password
    password: PasswordSchema().meta({
      description: 'Password',
      example: 'Sup3r-Secret-Passw0rd!',
    }),
// turystack:end
// turystack:if phone_required
    phone: userSchema.shape.phone.meta({
      description: 'E.164 number',
      example: '+5511998877665',
    }),
// turystack:end
// turystack:if sign_up_phone_code
    phone_code: OtpCodeSchema().meta({
      description: 'Code sent to the number',
      example: '482913',
    }),
// turystack:end
    time_zone: userTimeZoneSchema.optional().catch(undefined),
  })
  .extend(transactionSchema.shape)
  .strict()

export const accountAuthRoutes = [
  defineRoute({
    audience: 'auth',
    body: signUpBody,
// turystack:if sign_up_email_code || sign_up_phone_code
    description: 'Creates an account, or an organization for the one the codes prove, and signs the person in.',
// turystack:else
    description: 'Creates an account and completes the pending authorization.',
// turystack:end
    exceptions: [
      iamExceptions.alreadyRegistered,
// turystack:if sign_up_email_code || sign_up_phone_code
      iamExceptions.verificationFailed,
// turystack:end
// turystack:if phone_required && !phone_proof
      iamExceptions.phoneTaken,
// turystack:end
    ],
    method: 'POST',
    mocks: {
// turystack:if sign_up_email_code || sign_up_phone_code
      default: SIGNED_UP,
// turystack:else
      default: SIGNED_IN,
// turystack:end
      denied: iamExceptions.alreadyRegistered,
      error: failure(
        401,
        'oauth.invalid_grant',
        'Este pedido expirou. Comece de novo a partir do aplicativo.',
      ),
    },
    operationId: 'signUp',
    path: 'sign-up',
// turystack:if sign_up_email_code || sign_up_phone_code
    response: signUpResponse,
// turystack:else
    response: nextActionResponseSchema,
// turystack:end
    status: 201,
    summary: 'Create Account',
    tag: 'User',
  }),
]

export type SignUpBody = z.infer<typeof signUpBody>
