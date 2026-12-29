/**
 * The operationId each generated route declares (`CTL-15`): the verb of the
 * use-case or orchestrator it calls and the resource. Read by the route
 * contracts' writers and by the scenario tags of the E2E tests, so a test
 * names the operation the contract publishes. The routes every signed-in
 * audience serves are named once, for any audience.
 */
const EVERY_AUDIENCE: Readonly<Record<string, string>> = {
  'DELETE sessions/{session_id}': 'revokeSession',
  'DELETE user-social-identities/{user_social_identity_id}':
    'deleteUserSocialIdentity',
  'GET profile': 'getProfile',
  'GET profile/impact': 'getProfileImpact',
  'GET sessions': 'listSessions',
  'PATCH profile': 'updateProfile',
  'POST profile:change-password': 'changePassword',
  'POST profile:confirm-email-change': 'confirmEmailChange',
  'POST profile:confirm-phone-change': 'confirmPhoneChange',
  'POST profile:delete-account': 'deleteAccount',
  'POST profile:request-email-change': 'requestEmailChange',
  'POST profile:request-phone-change': 'requestPhoneChange',
  'POST profile:send-verification-code': 'sendVerificationCode',
  'POST profile:verify-contact': 'verifyContact',
  'POST session:sign-out': 'signOut',
  'POST session:switch': 'switchSession',
  'POST session:switch-workspace': 'switchWorkspace',
  'POST sessions:revoke-others': 'revokeOtherSessions',
  'POST storage:sign-upload': 'signUploadUrl',
}

const BY_AUDIENCE: Readonly<Record<string, Readonly<Record<string, string>>>> =
  {
    auth: {
      'GET invitations': 'getInvitation',
      'GET organizations': 'listOrganizations',
      'POST code': 'sendCode',
      'POST invitation:accept': 'acceptInvitation',
      'POST invitation:send-code': 'sendInvitationCode',
      'POST invitation:verify': 'verifyInvitation',
      'POST organization': 'chooseOrganization',
      'POST password-reset': 'resetPassword',
      'POST session:refresh': 'refreshSession',
      'POST sign-in': 'signIn',
      'POST sign-in-with-code': 'signInWithCode',
      'POST sign-up': 'signUp',
      'POST social': 'signInWithProvider',
      'POST transactions': 'createTransaction',
    },
    backoffice: {
      'DELETE members/{membership_id}': 'removeMember',
      'DELETE members/{user_role_id}': 'removeMember',
      'GET invitations': 'listInvitations',
      'GET invitations/{invitation_id}': 'getInvitation',
      'GET members': 'listMembers',
      'GET members/{membership_id}': 'getMember',
      'GET members/{membership_id}/impact': 'getMemberImpact',
      'GET members/{user_role_id}': 'getMember',
      'GET members/{user_role_id}/impact': 'getMemberImpact',
      'GET organizations': 'listOrganizations',
      'GET organizations/{organization_id}': 'getOrganization',
      'GET organizations/{organization_id}/impact': 'getOrganizationImpact',
      'GET organizations/{organization_id}/invitations':
        'listOrganizationInvitations',
      'GET organizations/{organization_id}/invitations/{invitation_id}':
        'getOrganizationInvitation',
      'GET organizations/{organization_id}/members': 'listOrganizationMembers',
      'GET users': 'listUsers',
      'GET users/{user_id}': 'getUser',
      'GET users/{user_id}/memberships': 'listUserMemberships',
      'POST invitations': 'inviteMember',
      'POST invitations/{invitation_id}:resend': 'resendInvitation',
      'POST invitations/{invitation_id}:revoke': 'revokeInvitation',
      'POST members/{membership_id}:change-role': 'changeMemberRole',
      'POST members/{user_role_id}:change-role': 'changeMemberRole',
      'POST organizations': 'createOrganization',
      'POST organizations/{organization_id}:reinstate': 'reinstateOrganization',
      'POST organizations/{organization_id}:suspend': 'suspendOrganization',
      'POST organizations/{organization_id}/invitations': 'inviteFirstOwner',
      'POST organizations/{organization_id}/invitations/{invitation_id}:resend':
        'resendOrganizationInvitation',
      'POST organizations/{organization_id}/invitations/{invitation_id}:revoke':
        'revokeOrganizationInvitation',
      'POST users': 'createUser',
    },
    console: {
      'DELETE members/{membership_id}': 'removeMember',
      'DELETE organizations/{organization_id}': 'deleteOrganization',
      'DELETE roles/{role_id}': 'deleteRole',
      'DELETE workspaces/{workspace_id}': 'deleteWorkspace',
      'GET invitations': 'listInvitations',
      'GET invitations/{invitation_id}': 'getInvitation',
      'GET members': 'listMembers',
      'GET members/{membership_id}': 'getMember',
      'GET members/{membership_id}/impact': 'getMemberImpact',
      'GET organizations': 'listOrganizations',
      'GET organizations/{organization_id}': 'getOrganization',
      'GET organizations/{organization_id}/impact': 'getOrganizationImpact',
      'GET permissions': 'listPermissions',
      'GET roles': 'listRoles',
      'GET roles/{role_id}': 'getRole',
      'GET workspaces': 'listWorkspaces',
      'GET workspaces/{workspace_id}': 'getWorkspace',
      'GET workspaces/{workspace_id}/impact': 'getWorkspaceImpact',
      'PATCH organizations/{organization_id}': 'updateOrganization',
      'PATCH roles/{role_id}': 'updateRole',
      'PATCH workspaces/{workspace_id}': 'updateWorkspace',
      'POST invitations': 'inviteMember',
      'POST invitations/{invitation_id}:resend': 'resendInvitation',
      'POST invitations/{invitation_id}:revoke': 'revokeInvitation',
      'POST members/{membership_id}:change-role': 'changeMemberRole',
      'POST organizations': 'createOrganization',
      'POST roles': 'createRole',
      'POST workspaces': 'createWorkspace',
    },
  }

/** The operationId of a generated route; an unknown one fails the generator, never the project. */
export function operationIdOf(
  method: string,
  audience: string,
  path: string,
): string {
  const key = `${method.toUpperCase()} ${path}`
  const operationId = BY_AUDIENCE[audience]?.[key] ?? EVERY_AUDIENCE[key]

  if (!operationId) {
    throw new Error(
      `No operationId for ${key} on ${audience}: name it in operation-ids.ts`,
    )
  }

  return operationId
}
