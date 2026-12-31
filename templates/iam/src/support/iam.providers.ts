// turystack:file-if workspaces
import { IamNotificationRecipients } from '@/notifications/iam.notification-recipients.js'
import { SeedIam } from '@/support/iam.seed.js'

import { AcceptInvitationOrchestrator } from '@/orchestrators/invitation/accept-invitation/index.js'
// turystack:if company_invite_only
import { InviteFirstOwnerOrchestrator } from '@/orchestrators/invitation/invite-first-owner/index.js'
// turystack:end
import { InviteMemberOrchestrator } from '@/orchestrators/invitation/invite-member/index.js'
// turystack:if invite_link
import { SendInvitationCodeOrchestrator } from '@/orchestrators/invitation/send-invitation-code/index.js'
import { VerifyInvitationOrchestrator } from '@/orchestrators/invitation/verify-invitation/index.js'
// turystack:end
import { GetInvitationOrchestrator } from '@/orchestrators/invitation/get-invitation/index.js'
// turystack:if company_invite_only
import { ResendFirstOwnerInvitationOrchestrator } from '@/orchestrators/invitation/resend-first-owner-invitation/index.js'
// turystack:end
import { ResendInvitationOrchestrator } from '@/orchestrators/invitation/resend-invitation/index.js'
import { ChangeMemberRoleOrchestrator } from '@/orchestrators/membership/change-member-role/index.js'
import { RemoveMemberOrchestrator } from '@/orchestrators/membership/remove-member/index.js'
import { DeleteOrganizationOrchestrator } from '@/orchestrators/organization/delete-organization/index.js'
// turystack:if open_sign_up
import { CreateOrganizationOrchestrator } from '@/orchestrators/organization/create-organization/index.js'
// turystack:end
// turystack:if company_invite_only
import { InviteOrganizationOrchestrator } from '@/orchestrators/organization/invite-organization/index.js'
// turystack:end
// turystack:if code_request
import { SendCodeOrchestrator } from '@/orchestrators/otp/send-code/index.js'
// turystack:end
import { CreateRoleOrchestrator } from '@/orchestrators/role/create-role/index.js'
import { UpdateRoleOrchestrator } from '@/orchestrators/role/update-role/index.js'
import { ChooseOrganizationOrchestrator } from '@/orchestrators/session/choose-organization/index.js'
import { CompleteSignInOrchestrator } from '@/orchestrators/session/complete-sign-in/index.js'
// turystack:if sign_in_code
import { SignInWithCodeOrchestrator } from '@/orchestrators/session/sign-in-with-code/index.js'
// turystack:end
import { SwitchSessionOrchestrator } from '@/orchestrators/session/switch-session/index.js'
import { SwitchWorkspaceOrchestrator } from '@/orchestrators/session/switch-workspace/index.js'
// turystack:if sign_in_password
import { ChangePasswordOrchestrator } from '@/orchestrators/user/change-password/index.js'
// turystack:end
// turystack:if email_proof
import { ConfirmEmailChangeOrchestrator } from '@/orchestrators/user/confirm-email-change/index.js'
// turystack:end
// turystack:if phone_proof
import { ConfirmPhoneChangeOrchestrator } from '@/orchestrators/user/confirm-phone-change/index.js'
// turystack:end
// turystack:if email_proof
import { RequestEmailChangeOrchestrator } from '@/orchestrators/user/request-email-change/index.js'
// turystack:end
// turystack:if phone_proof
import { RequestPhoneChangeOrchestrator } from '@/orchestrators/user/request-phone-change/index.js'
// turystack:end
// turystack:if email_verification
import { RequestVerificationCodeOrchestrator } from '@/orchestrators/user/request-verification-code/index.js'
// turystack:end
// turystack:if sign_in_password
import { ResetPasswordOrchestrator } from '@/orchestrators/user/reset-password/index.js'
// turystack:end
// turystack:if sign_in_social
import { SignInWithProviderOrchestrator } from '@/orchestrators/user/sign-in-with-provider/index.js'
// turystack:end
// turystack:if sign_up_form
import { SignUpOrchestrator } from '@/orchestrators/user/sign-up/index.js'
// turystack:end
// turystack:if email_verification
import { VerifyContactOrchestrator } from '@/orchestrators/user/verify-contact/index.js'
// turystack:end
import { DeleteWorkspaceOrchestrator } from '@/orchestrators/workspace/delete-workspace/index.js'
import { ClaimInvitationUseCase } from '@/use-cases/invitation/claim-invitation/index.js'
import { GetAcceptableInvitationUseCase } from '@/use-cases/invitation/get-acceptable-invitation/index.js'
import { GetInvitationUseCase } from '@/use-cases/invitation/get-invitation/index.js'
import { CreateInvitationUseCase } from '@/use-cases/invitation/create-invitation/index.js'
import { ListInvitationsUseCase } from '@/use-cases/invitation/list-invitations/index.js'
// turystack:if invite_link
import { VerifyInvitationUseCase } from '@/use-cases/invitation/verify-invitation/index.js'
// turystack:end
import { RenewInvitationUseCase } from '@/use-cases/invitation/renew-invitation/index.js'
import { RevokeInvitationUseCase } from '@/use-cases/invitation/revoke-invitation/index.js'
// turystack:if company_invite_only
import { VerifyNoPendingInvitationUseCase } from '@/use-cases/invitation/verify-no-pending-invitation/index.js'
// turystack:end
import { RevokeOrganizationInvitationsUseCase } from '@/use-cases/invitation/revoke-organization-invitations/index.js'
import { RevokeWorkspaceInvitationsUseCase } from '@/use-cases/invitation/revoke-workspace-invitations/index.js'
import { GetMembershipScopeUseCase } from '@/use-cases/membership/get-membership-scope/index.js'
import { CreateMembershipUseCase } from '@/use-cases/membership/create-membership/index.js'
// turystack:if company && open_sign_up && sign_in_social
import { ListCustomerMembershipsByUserIdUseCase } from '@/use-cases/membership/list-customer-memberships-by-user-id/index.js'
// turystack:end
import { FindMembershipUseCase } from '@/use-cases/membership/find-membership/index.js'
import { GetMembershipImpactUseCase } from '@/use-cases/membership/get-membership-impact/index.js'
import { GetMembershipUseCase } from '@/use-cases/membership/get-membership/index.js'
import { ListMembershipsUseCase } from '@/use-cases/membership/list-memberships/index.js'
import { DeleteMembershipUseCase } from '@/use-cases/membership/delete-membership/index.js'
import { DeleteUserMembershipsUseCase } from '@/use-cases/membership/delete-user-memberships/index.js'
import { DeleteOrganizationMembershipsUseCase } from '@/use-cases/membership/delete-organization-memberships/index.js'
import { DeleteWorkspaceMembershipsUseCase } from '@/use-cases/membership/delete-workspace-memberships/index.js'
import { GetSignInScopeUseCase } from '@/use-cases/membership/get-sign-in-scope/index.js'
import { ChangeMembershipRoleUseCase } from '@/use-cases/membership/change-membership-role/index.js'
import { VerifyOrganizationAdmissionUseCase } from '@/use-cases/organization/verify-organization-admission/index.js'
import { CreateOrganizationUseCase } from '@/use-cases/organization/create-organization/index.js'
import { DeleteOrganizationUseCase } from '@/use-cases/organization/delete-organization/index.js'
import { GetOrganizationImpactUseCase } from '@/use-cases/organization/get-organization-impact/index.js'
import { GetOrganizationUseCase } from '@/use-cases/organization/get-organization/index.js'
// turystack:if company_invite_only
import { GetCustomerOrganizationUseCase } from '@/use-cases/organization/get-customer-organization/index.js'
// turystack:end
import { GetPlatformOrganizationUseCase } from '@/use-cases/organization/get-platform-organization/index.js'
import { GetSuspensionImpactUseCase } from '@/use-cases/organization/get-suspension-impact/index.js'
import { ReinstateOrganizationUseCase } from '@/use-cases/organization/reinstate-organization/index.js'
import { SuspendOrganizationUseCase } from '@/use-cases/organization/suspend-organization/index.js'
import { ListOrganizationsUseCase } from '@/use-cases/organization/list-organizations/index.js'
import { UpdateOrganizationUseCase } from '@/use-cases/organization/update-organization/index.js'
import { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'
import { CreateOtpUseCase } from '@/use-cases/otp/create-otp/index.js'
import { ListPermissionsByKeysUseCase } from '@/use-cases/permission/list-permissions-by-keys/index.js'
import { ListPermissionsUseCase } from '@/use-cases/permission/list-permissions/index.js'
import { CreatePlatformRoleUseCase } from '@/use-cases/role/create-platform-role/index.js'
import { CreateRoleUseCase } from '@/use-cases/role/create-role/index.js'
import { DeleteRoleUseCase } from '@/use-cases/role/delete-role/index.js'
import { UpdateRoleUseCase } from '@/use-cases/role/update-role/index.js'
import { GetAssignableRoleUseCase } from '@/use-cases/role/get-assignable-role/index.js'
import { GetRoleKeysUseCase } from '@/use-cases/role/get-role-keys/index.js'
import { GetRoleUseCase } from '@/use-cases/role/get-role/index.js'
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
import { ListRolesUseCase } from '@/use-cases/role/list-roles/index.js'
// turystack:if email_proof
// turystack:if sign_in_social
import { CreateUserSocialIdentityUseCase } from '@/use-cases/user-social-identity/create-user-social-identity/index.js'
// turystack:end
// turystack:end
// turystack:if open_sign_up
import { VerifySignUpClientUseCase } from '@/use-cases/session/verify-sign-up-client/index.js'
// turystack:end
import { ChangeSessionOrganizationUseCase } from '@/use-cases/session/change-session-organization/index.js'
import { ChangeSessionWorkspaceUseCase } from '@/use-cases/session/change-session-workspace/index.js'
import { CompleteAuthorizationUseCase } from '@/use-cases/session/complete-authorization/index.js'
import { ListSessionsUseCase } from '@/use-cases/session/list-sessions/index.js'
import { CreateSessionUseCase } from '@/use-cases/session/create-session/index.js'
import { GetSignInClientUseCase } from '@/use-cases/session/get-sign-in-client/index.js'
import { GetSignInIdentityUseCase } from '@/use-cases/session/get-sign-in-identity/index.js'
import { ChangeSessionScopeUseCase } from '@/use-cases/session/change-session-scope/index.js'
import { RevokeSessionsUseCase } from '@/use-cases/session/revoke-sessions/index.js'
import { RotateSessionUseCase } from '@/use-cases/session/rotate-session/index.js'
// turystack:if email_proof
import { ChangeUserEmailUseCase } from '@/use-cases/user/change-user-email/index.js'
// turystack:end
// turystack:if phone_proof
import { ChangeUserPhoneUseCase } from '@/use-cases/user/change-user-phone/index.js'
// turystack:end
// turystack:if company && sign_up_email_code || company && sign_up_form && sign_up_phone_code
import { VerifySignUpUserUseCase } from '@/use-cases/user/verify-sign-up-user/index.js'
// turystack:end
import { FindUserUseCase } from '@/use-cases/user/find-user/index.js'
import { DeleteUserOrchestrator } from '@/orchestrators/user/delete-user/index.js'
import { GetUserImpactOrchestrator } from '@/orchestrators/user/get-user-impact/index.js'
import { DeleteUserUseCase } from '@/use-cases/user/delete-user/index.js'
import { GetUserImpactUseCase } from '@/use-cases/user/get-user-impact/index.js'
// turystack:if sign_in_social
import { DeleteUserSocialIdentityOrchestrator } from '@/orchestrators/user-social-identity/delete-user-social-identity/index.js'
import { VerifySocialIdentityUnlinkUseCase } from '@/use-cases/user/verify-social-identity-unlink/index.js'
import { DeleteUserSocialIdentityUseCase } from '@/use-cases/user-social-identity/delete-user-social-identity/index.js'
// turystack:end
import { ListUserDeletionBlockingUseCase } from '@/use-cases/membership/list-user-deletion-blocking/index.js'
import { GetUserProfileUseCase } from '@/use-cases/user/get-user-profile/index.js'
import { GetUserUseCase } from '@/use-cases/user/get-user/index.js'
import { ListUsersUseCase } from '@/use-cases/user/list-users/index.js'
import { VerifyUserProofUseCase } from '@/use-cases/user/verify-user-proof/index.js'
import { CreateProvedSessionOrchestrator } from '@/orchestrators/session/create-proved-session/index.js'
// turystack:if sign_in_code || invitation_code || sign_in_social || company && sign_up_email_code || company && sign_up_form && sign_up_phone_code
import { ChangeUserLastSignInUseCase } from '@/use-cases/user/change-user-last-sign-in/index.js'
// turystack:end
import { CreateUserUseCase } from '@/use-cases/user/create-user/index.js'
// turystack:if sign_in_password
import { ResetUserPasswordUseCase } from '@/use-cases/user/reset-user-password/index.js'
// turystack:end
import { FindAccessProfileUseCase } from '@/use-cases/user/find-access-profile/index.js'
// turystack:if sign_in_social
import { FindSocialUserUseCase } from '@/use-cases/user/find-social-user/index.js'
// turystack:end
// turystack:if sign_in_password
import { VerifyUserPasswordUseCase } from '@/use-cases/user/verify-user-password/index.js'
import { ChangeUserPasswordUseCase } from '@/use-cases/user/change-user-password/index.js'
// turystack:end
import { UpdateUserProfileOrchestrator } from '@/orchestrators/user/update-user-profile/index.js'
import { CreateUserAvatarFileUseCase } from '@/use-cases/user/create-user-avatar-file/index.js'
import { DeleteUserAvatarFilesUseCase } from '@/use-cases/user/delete-user-avatar-files/index.js'
import { UpdateUserUseCase } from '@/use-cases/user/update-user/index.js'
// turystack:if email_verification
import { VerifyUserEmailUseCase } from '@/use-cases/user/verify-user-email/index.js'
// turystack:end
import { CreateWorkspaceUseCase } from '@/use-cases/workspace/create-workspace/index.js'
import { DeleteOrganizationWorkspacesUseCase } from '@/use-cases/workspace/delete-organization-workspaces/index.js'
import { DeleteWorkspaceUseCase } from '@/use-cases/workspace/delete-workspace/index.js'
import { GetWorkspaceImpactUseCase } from '@/use-cases/workspace/get-workspace-impact/index.js'
import { GetWorkspaceUseCase } from '@/use-cases/workspace/get-workspace/index.js'
import { ListWorkspacesUseCase } from '@/use-cases/workspace/list-workspaces/index.js'
import { UpdateWorkspaceUseCase } from '@/use-cases/workspace/update-workspace/index.js'
import { ListAdministratorUserIdsUseCase } from '@/use-cases/membership/list-administrator-user-ids/index.js'
import { ListTeamUserIdsUseCase } from '@/use-cases/membership/list-team-user-ids/index.js'
import { ListUserContactsByIdsUseCase } from '@/use-cases/user/list-user-contacts-by-ids/index.js'

/** Every operation of the domain, and what serves the OAuth server and the seed: what the API registers once. */
export const iamProviders = [
  AcceptInvitationOrchestrator,
  CreatePlatformRoleUseCase,
  CreateRoleUseCase,
// turystack:if open_sign_up
  VerifySignUpClientUseCase,
// turystack:end
  VerifyOrganizationAdmissionUseCase,
  ChangeMemberRoleOrchestrator,
// turystack:if email_proof
  ChangeUserEmailUseCase,
// turystack:end
// turystack:if phone_proof
  ChangeUserPhoneUseCase,
// turystack:end
// turystack:if sign_in_password
  ChangePasswordOrchestrator,
// turystack:end
  ChooseOrganizationOrchestrator,
  GetMembershipScopeUseCase,
  ClaimInvitationUseCase,
// turystack:if email_proof
  ConfirmEmailChangeOrchestrator,
// turystack:end
// turystack:if phone_proof
  ConfirmPhoneChangeOrchestrator,
// turystack:end
  ChangeSessionOrganizationUseCase,
  ChangeSessionWorkspaceUseCase,
  CompleteAuthorizationUseCase,
  CompleteSignInOrchestrator,
  ConsumeOtpUseCase,
// turystack:if company_invite_only
  InviteFirstOwnerOrchestrator,
  ListTeamUserIdsUseCase,
// turystack:end
  InviteMemberOrchestrator,
  CreateMembershipUseCase,
  CreateOrganizationUseCase,
  CreateRoleOrchestrator,
  CreateWorkspaceUseCase,
  DeleteOrganizationOrchestrator,
  DeleteRoleUseCase,
  DeleteWorkspaceOrchestrator,
  DeleteOrganizationUseCase,
  DeleteOrganizationWorkspacesUseCase,
  DeleteWorkspaceUseCase,
  UpdateRoleUseCase,
  GetAcceptableInvitationUseCase,
// turystack:if company && open_sign_up && sign_in_social
  ListCustomerMembershipsByUserIdUseCase,
// turystack:end
  FindMembershipUseCase,
  ListPermissionsByKeysUseCase,
// turystack:if company && sign_up_email_code || company && sign_up_form && sign_up_phone_code
  VerifySignUpUserUseCase,
// turystack:end
  FindUserUseCase,
// turystack:if open_sign_up
  CreateOrganizationOrchestrator,
// turystack:end
// turystack:if company_invite_only
  InviteOrganizationOrchestrator,
// turystack:end
  GetAssignableRoleUseCase,
  GetInvitationUseCase,
  GetMembershipUseCase,
  GetMembershipImpactUseCase,
  GetOrganizationUseCase,
// turystack:if company_invite_only
  GetCustomerOrganizationUseCase,
// turystack:end
  GetPlatformOrganizationUseCase,
  GetSuspensionImpactUseCase,
  ReinstateOrganizationUseCase,
  SuspendOrganizationUseCase,
  GetOrganizationImpactUseCase,
  GetUserProfileUseCase,
  GetUserImpactOrchestrator,
  GetUserImpactUseCase,
  ListUserDeletionBlockingUseCase,
  GetRoleUseCase,
  GetRoleKeysUseCase,
  GetShippedRoleUseCase,
  GetUserUseCase,
  GetWorkspaceUseCase,
  GetWorkspaceImpactUseCase,
  CreateInvitationUseCase,
  ListInvitationsUseCase,
  ListMembershipsUseCase,
  ListOrganizationsUseCase,
  ListPermissionsUseCase,
  ListRolesUseCase,
  ListSessionsUseCase,
  ListUsersUseCase,
  ListWorkspacesUseCase,
  CreateSessionUseCase,
  GetInvitationOrchestrator,
  GetSignInClientUseCase,
  GetSignInIdentityUseCase,
// turystack:if sign_in_code || invitation_code || sign_in_social || company && sign_up_email_code || company && sign_up_form && sign_up_phone_code
  ChangeUserLastSignInUseCase,
// turystack:end
  CreateProvedSessionOrchestrator,
  VerifyUserProofUseCase,
  CreateUserUseCase,
  DeleteUserOrchestrator,
  DeleteUserUseCase,
// turystack:if sign_in_social
  DeleteUserSocialIdentityOrchestrator,
  DeleteUserSocialIdentityUseCase,
  VerifySocialIdentityUnlinkUseCase,
// turystack:end
  RemoveMemberOrchestrator,
  DeleteMembershipUseCase,
  DeleteUserMembershipsUseCase,
  DeleteOrganizationMembershipsUseCase,
  DeleteWorkspaceMembershipsUseCase,
  UpdateWorkspaceUseCase,
  RenewInvitationUseCase,
// turystack:if invite_link
  SendInvitationCodeOrchestrator,
  VerifyInvitationOrchestrator,
  VerifyInvitationUseCase,
// turystack:end
// turystack:if sign_in_password
  ResetUserPasswordUseCase,
// turystack:end
  CreateOtpUseCase,
// turystack:if email_proof
  RequestEmailChangeOrchestrator,
// turystack:end
// turystack:if phone_proof
  RequestPhoneChangeOrchestrator,
// turystack:end
// turystack:if email_verification
  RequestVerificationCodeOrchestrator,
// turystack:end
  ChangeSessionScopeUseCase,
// turystack:if company_invite_only
  ResendFirstOwnerInvitationOrchestrator,
// turystack:end
  ResendInvitationOrchestrator,
// turystack:if sign_in_password
  ResetPasswordOrchestrator,
// turystack:end
  FindAccessProfileUseCase,
  GetSignInScopeUseCase,
// turystack:if sign_in_social
  FindSocialUserUseCase,
// turystack:end
// turystack:if email_proof
// turystack:if sign_in_social
  CreateUserSocialIdentityUseCase,
// turystack:end
// turystack:end
  RevokeInvitationUseCase,
// turystack:if company_invite_only
  VerifyNoPendingInvitationUseCase,
// turystack:end
  RevokeOrganizationInvitationsUseCase,
  RevokeSessionsUseCase,
  RevokeWorkspaceInvitationsUseCase,
  RotateSessionUseCase,
  SeedIam,
// turystack:if code_request
  SendCodeOrchestrator,
// turystack:end
// turystack:if sign_in_code
  SignInWithCodeOrchestrator,
// turystack:end
// turystack:if sign_in_password
  VerifyUserPasswordUseCase,
// turystack:end
// turystack:if sign_in_social
  SignInWithProviderOrchestrator,
// turystack:end
// turystack:if sign_up_form
  SignUpOrchestrator,
// turystack:end
  SwitchSessionOrchestrator,
  SwitchWorkspaceOrchestrator,
  ChangeMembershipRoleUseCase,
  UpdateOrganizationUseCase,
// turystack:if sign_in_password
  ChangeUserPasswordUseCase,
// turystack:end
  UpdateUserUseCase,
  CreateUserAvatarFileUseCase,
  DeleteUserAvatarFilesUseCase,
  UpdateUserProfileOrchestrator,
  UpdateRoleOrchestrator,
// turystack:if email_verification
  VerifyContactOrchestrator,
  VerifyUserEmailUseCase,
// turystack:end
]

/** Who a notification reaches: what the notifications worker registers, and nothing else of the domain. */
export const iamNotificationProviders = [
  IamNotificationRecipients,
  ListAdministratorUserIdsUseCase,
  ListTeamUserIdsUseCase,
  ListUserContactsByIdsUseCase,
]
