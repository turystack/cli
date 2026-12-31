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
      'role_organization_required',
    ],
    conflict: [
// turystack:if phone_required
      'phone_required',
// turystack:end
      'already_registered',
// turystack:if workspaces
      'single_workspace_organization',
// turystack:end
// turystack:if company_invite_only
      'organization_has_owner',
// turystack:end
      'organization_already_suspended',
      'organization_not_suspended',
      'platform_always_active',
// turystack:if workspaces
      'workspace_already_exists',
// turystack:end
      'already_member',
      'invitation_pending',
      'invitation_closed',
      'last_owner',
      'last_operator',
// turystack:if sign_in_social
      'last_sign_in_method',
// turystack:end
      'role_already_exists',
      'role_not_editable',
      'role_in_use',
      'role_above_yours',
// turystack:if workspaces
      'default_workspace',
// turystack:end
      'slug_taken',
// turystack:if phone
      'phone_taken',
// turystack:end
// turystack:if email
      'email_taken',
// turystack:end
    ],
    forbidden: [
      'organization_suspended',
      'membership_suspended',
      'out_of_scope',
      'backoffice_role_outside_platform',
      'organization_outside_client',
// turystack:if open_sign_up || sign_in_social
      'sign_up_closed',
// turystack:end
    ],
    internalServerError: [
      'role_not_found',
    ],
    notFound: [
      'organization_not_found',
      'user_not_found',
// turystack:if sign_in_social
      'social_identity_not_found',
// turystack:end
      'membership_not_found',
      'invitation_not_found',
      'role_unavailable',
// turystack:if workspaces
      'workspace_not_found',
// turystack:end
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
