import {
  createExceptions,
  type InferCreateExceptions,
} from '@turystack/exceptions'
import {
  AccessForbiddenException,
  type AccessUnauthorizedException,
} from '@turystack/nestjs-access'

/** The codes this domain answers with, each under the `iam.` prefix. */
export const iamExceptions = createExceptions((exceptions) =>
  exceptions.module('iam', {
    badRequest: [
// turystack:if sign_in_password
      'current_password_incorrect',
// turystack:end
      'verification_failed',
      'permission_not_grantable',
// turystack:if sign_in_social && email_required
      'provider_email_unverified',
// turystack:end
// turystack:if email_proof
      'email_unchanged',
// turystack:end
// turystack:if phone_proof
      'phone_unchanged',
// turystack:end
    ],
    conflict: [
// turystack:if phone_required
      'phone_required',
// turystack:end
      'already_registered',
      'already_member',
      'invitation_pending',
      'invitation_closed',
      'last_operator',
// turystack:if sign_in_social
      'last_sign_in_method',
// turystack:end
      'role_already_exists',
      'role_not_editable',
      'role_in_use',
      'role_above_yours',
// turystack:if phone
      'phone_taken',
// turystack:end
// turystack:if email
      'email_taken',
// turystack:end
    ],
    forbidden: [
      'out_of_scope',
      'invitation_outside_client',
// turystack:if open_sign_up || sign_in_social
      'sign_up_closed',
// turystack:end
    ],
    internalServerError: [
      'role_not_found',
    ],
    notFound: [
      'user_not_found',
// turystack:if sign_in_social
      'social_identity_not_found',
// turystack:end
      'member_not_found',
      'invitation_not_found',
      'role_unavailable',
      'session_not_found',
    ],
    tooManyRequests: [
      'otp_limit_exceeded',
    ],
    unauthorized: [
      'invalid_credentials',
// turystack:if account_code
      'invalid_code',
// turystack:end
      'invitation_not_acceptable',
// turystack:if invite_link
      'invitation_contact_unproved',
// turystack:end
    ],
  }),
)

/** The standard refusals of @turystack/nestjs-access a route of this domain answers on its own. */
export const accessExceptions = {
  forbidden: AccessForbiddenException,
}

export type IamExceptionCode =
  | InferCreateExceptions<typeof iamExceptions>
  | (typeof AccessUnauthorizedException)['code']
  | (typeof AccessForbiddenException)['code']
