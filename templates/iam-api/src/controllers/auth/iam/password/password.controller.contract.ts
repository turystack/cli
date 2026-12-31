// turystack:file-if sign_in_password
import { accessExceptions, iamExceptions } from '__SCOPE__/iam'
import { z } from 'zod'

import { OtpCodeSchema, PasswordSchema } from '@turystack/fields'
import {
  nextActionResponseSchema,
  transactionSchema,
} from '@turystack/nestjs-oauth/contract'
import { defineRoute, failure } from '@turystack/nestjs-server/contract'

import { SIGNED_IN } from '@/controllers/auth/iam/session/session.controller.contract.js'
// turystack:if phone_proof
import { userIdentifierSchema } from '__SCOPE__/iam'
// turystack:else
import { userSchema } from '__SCOPE__/iam'
// turystack:end

export const resetPasswordBody = z
  .object({
    code: OtpCodeSchema().meta({
      description: 'Code sent for the reset',
      example: '482913',
    }),
// turystack:if phone_proof
    identifier: userIdentifierSchema,
// turystack:else
    email: userSchema.shape.email.meta({
      description: 'Account address',
      example: 'ana@acme.com.br',
    }),
// turystack:end
    password: PasswordSchema().meta({
      description: 'New password',
      example: 'An0ther-Secret-Passw0rd!',
    }),
  })
  .extend(transactionSchema.shape)
  .strict()

export const passwordAuthRoutes = [
  defineRoute({
    audience: 'auth',
    body: resetPasswordBody,
    description: 'Sets a new password with a reset code and completes the pending authorization.',
    exceptions: [
      iamExceptions.invalidCode,
      accessExceptions.forbidden,
    ],
    method: 'POST',
    mocks: {
      default: SIGNED_IN,
      denied: iamExceptions.invalidCode,
      error: failure(
        400,
        'validation.invalid_payload',
        'Escolha uma senha mais forte.',
      ),
    },
    operationId: 'resetPassword',
    path: 'password-reset',
    response: nextActionResponseSchema,
    summary: 'Reset Password',
    tag: 'User',
  }),
]

export type ResetPasswordBody = z.infer<typeof resetPasswordBody>
