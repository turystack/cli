import { IamNotificationRecipients } from '@/notifications/iam.notification-recipients.js'
import { SeedIam } from '@/support/iam.seed.js'

import { AcceptInvitationOrchestrator } from '@/orchestrators/invitation/accept-invitation/index.js'
import { InviteMemberOrchestrator } from '@/orchestrators/invitation/invite-member/index.js'
// turystack:if invite_link
import { SendInvitationCodeOrchestrator } from '@/orchestrators/invitation/send-invitation-code/index.js'
import { VerifyInvitationOrchestrator } from '@/orchestrators/invitation/verify-invitation/index.js'
// turystack:end
import { GetInvitationOrchestrator } from '@/orchestrators/invitation/get-invitation/index.js'
import { ResendInvitationOrchestrator } from '@/orchestrators/invitation/resend-invitation/index.js'
import { ChangeMemberRoleOrchestrator } from '@/orchestrators/user-role/change-member-role/index.js'
import { RemoveMemberOrchestrator } from '@/orchestrators/user-role/remove-member/index.js'
// turystack:if code_request
import { SendCodeOrchestrator } from '@/orchestrators/otp/send-code/index.js'
// turystack:end
import { CreateRoleOrchestrator } from '@/orchestrators/role/create-role/index.js'
import { UpdateRoleOrchestrator } from '@/orchestrators/role/update-role/index.js'
import { CompleteSignInOrchestrator } from '@/orchestrators/session/complete-sign-in/index.js'
// turystack:if sign_in_code
import { SignInWithCodeOrchestrator } from '@/orchestrators/session/sign-in-with-code/index.js'
// turystack:end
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
import { ClaimInvitationUseCase } from '@/use-cases/invitation/claim-invitation/index.js'
import { VerifyInvitationClientUseCase } from '@/use-cases/invitation/verify-invitation-client/index.js'
import { GetAcceptableInvitationUseCase } from '@/use-cases/invitation/get-acceptable-invitation/index.js'
import { GetInvitationUseCase } from '@/use-cases/invitation/get-invitation/index.js'
import { CreateInvitationUseCase } from '@/use-cases/invitation/create-invitation/index.js'
import { ListInvitationsUseCase } from '@/use-cases/invitation/list-invitations/index.js'
// turystack:if invite_link
import { VerifyInvitationUseCase } from '@/use-cases/invitation/verify-invitation/index.js'
// turystack:end
import { RenewInvitationUseCase } from '@/use-cases/invitation/renew-invitation/index.js'
import { RevokeInvitationUseCase } from '@/use-cases/invitation/revoke-invitation/index.js'
import { CreateUserRoleUseCase } from '@/use-cases/user-role/create-user-role/index.js'
import { FindUserRoleUseCase } from '@/use-cases/user-role/find-user-role/index.js'
import { GetUserRoleImpactUseCase } from '@/use-cases/user-role/get-user-role-impact/index.js'
import { GetUserRoleUseCase } from '@/use-cases/user-role/get-user-role/index.js'
import { ListUserRolesUseCase } from '@/use-cases/user-role/list-user-roles/index.js'
import { DeleteUserRoleUseCase } from '@/use-cases/user-role/delete-user-role/index.js'
import { DeleteUserRolesUseCase } from '@/use-cases/user-role/delete-user-roles/index.js'
import { ChangeUserRoleUseCase } from '@/use-cases/user-role/change-user-role/index.js'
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
import { CompleteAuthorizationUseCase } from '@/use-cases/session/complete-authorization/index.js'
import { ListSessionsUseCase } from '@/use-cases/session/list-sessions/index.js'
import { CreateSessionUseCase } from '@/use-cases/session/create-session/index.js'
import { GetSignInClientUseCase } from '@/use-cases/session/get-sign-in-client/index.js'
import { RevokeSessionsUseCase } from '@/use-cases/session/revoke-sessions/index.js'
import { RotateSessionUseCase } from '@/use-cases/session/rotate-session/index.js'
// turystack:if email_proof
import { ChangeUserEmailUseCase } from '@/use-cases/user/change-user-email/index.js'
// turystack:end
// turystack:if phone_proof
import { ChangeUserPhoneUseCase } from '@/use-cases/user/change-user-phone/index.js'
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
import { ListUserDeletionBlockingUseCase } from '@/use-cases/user-role/list-user-deletion-blocking/index.js'
import { GetUserProfileUseCase } from '@/use-cases/user/get-user-profile/index.js'
import { GetUserUseCase } from '@/use-cases/user/get-user/index.js'
import { ListUsersUseCase } from '@/use-cases/user/list-users/index.js'
import { VerifyUserProofUseCase } from '@/use-cases/user/verify-user-proof/index.js'
import { CreateProvedSessionOrchestrator } from '@/orchestrators/session/create-proved-session/index.js'
// turystack:if sign_in_code || invitation_code || sign_in_social
import { ChangeUserLastSignInUseCase } from '@/use-cases/user/change-user-last-sign-in/index.js'
// turystack:end
// turystack:if customer_by_team
import { CreateCustomerOrchestrator } from '@/orchestrators/user/create-customer/index.js'
import { CreateCustomerUserUseCase } from '@/use-cases/user/create-customer-user/index.js'
// turystack:end
// turystack:if contact_claim
import { VerifyUserContactUseCase } from '@/use-cases/user/verify-user-contact/index.js'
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
import { ListUserContactsByIdsUseCase } from '@/use-cases/user/list-user-contacts-by-ids/index.js'

/** Every operation of the domain, and what serves the OAuth server and the seed: what the API registers once. */
export const iamProviders = [
  AcceptInvitationOrchestrator,
  CreatePlatformRoleUseCase,
  CreateRoleUseCase,
// turystack:if open_sign_up
  VerifySignUpClientUseCase,
// turystack:end
  VerifyInvitationClientUseCase,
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
  ClaimInvitationUseCase,
// turystack:if email_proof
  ConfirmEmailChangeOrchestrator,
// turystack:end
// turystack:if phone_proof
  ConfirmPhoneChangeOrchestrator,
// turystack:end
  CompleteAuthorizationUseCase,
  CompleteSignInOrchestrator,
  ConsumeOtpUseCase,
  InviteMemberOrchestrator,
  CreateUserRoleUseCase,
  CreateRoleOrchestrator,
  DeleteRoleUseCase,
  UpdateRoleUseCase,
  GetAcceptableInvitationUseCase,
  FindUserRoleUseCase,
  ListPermissionsByKeysUseCase,
  FindUserUseCase,
  GetAssignableRoleUseCase,
  GetInvitationUseCase,
  GetUserRoleUseCase,
  GetUserRoleImpactUseCase,
  GetUserProfileUseCase,
  GetUserImpactOrchestrator,
  GetUserImpactUseCase,
  ListUserDeletionBlockingUseCase,
  GetRoleUseCase,
  GetRoleKeysUseCase,
  GetShippedRoleUseCase,
  GetUserUseCase,
  CreateInvitationUseCase,
  ListInvitationsUseCase,
  ListUserRolesUseCase,
  ListPermissionsUseCase,
  ListRolesUseCase,
  ListSessionsUseCase,
  ListUsersUseCase,
  CreateSessionUseCase,
  GetInvitationOrchestrator,
  GetSignInClientUseCase,
// turystack:if sign_in_code || invitation_code || sign_in_social
  ChangeUserLastSignInUseCase,
// turystack:end
  CreateProvedSessionOrchestrator,
  VerifyUserProofUseCase,
// turystack:if customer_by_team
  CreateCustomerOrchestrator,
  CreateCustomerUserUseCase,
// turystack:end
// turystack:if contact_claim
  VerifyUserContactUseCase,
// turystack:end
  CreateUserUseCase,
  DeleteUserOrchestrator,
  DeleteUserUseCase,
// turystack:if sign_in_social
  DeleteUserSocialIdentityOrchestrator,
  DeleteUserSocialIdentityUseCase,
  VerifySocialIdentityUnlinkUseCase,
// turystack:end
  RemoveMemberOrchestrator,
  DeleteUserRoleUseCase,
  DeleteUserRolesUseCase,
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
  ResendInvitationOrchestrator,
// turystack:if sign_in_password
  ResetPasswordOrchestrator,
// turystack:end
  FindAccessProfileUseCase,
// turystack:if sign_in_social
  FindSocialUserUseCase,
// turystack:end
// turystack:if email_proof
// turystack:if sign_in_social
  CreateUserSocialIdentityUseCase,
// turystack:end
// turystack:end
  RevokeInvitationUseCase,
  RevokeSessionsUseCase,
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
  ChangeUserRoleUseCase,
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
  ListUserContactsByIdsUseCase,
]
