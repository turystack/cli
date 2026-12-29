import { describe, expect, it } from 'vitest'

import { eventIdentifier } from '@turystack/nestjs-events'

import { InvitationClaimed, InvitationCreated, InvitationRevoked, mockInvitation } from '@/entities/invitation/index.js'
import {
  mockOtp,
  OtpConsumed,
  OtpCreated,
  otpEventDataSchema,
} from '@/entities/otp/index.js'
import { mockRole, RoleCreated } from '@/entities/role/index.js'
import { mockSession, SessionCreated, SessionRevoked } from '@/entities/session/index.js'
import { mockUser, UserCreated } from '@/entities/user/index.js'
import { mockUserRole, UserRoleCreated } from '@/entities/user-role/index.js'
// turystack:if sign_in_social
import { mockUserSocialIdentity, UserSocialIdentityCreated, UserSocialIdentityDeleted } from '@/entities/user-social-identity/index.js'
// turystack:end

// Consumers recognise a repeated delivery by these identifiers: a changed one
// makes every consumer act twice on the same fact.
describe('the identifier an event derives from its fact', () => {
  it('InvitationClaimed is told apart by invitation_id and claimed', () => {
    const invitation = mockInvitation()

    expect(eventIdentifier(...InvitationClaimed.identifier(invitation))).toBe(
      `${invitation.invitation_id}#claimed`,
    )
  })

  it('InvitationCreated is told apart by invitation_id', () => {
    const invitation = mockInvitation()

    expect(eventIdentifier(...InvitationCreated.identifier(invitation))).toBe(
      `${invitation.invitation_id}`,
    )
  })

  it('InvitationRevoked is told apart by invitation_id and revoked', () => {
    const invitation = mockInvitation()

    expect(eventIdentifier(...InvitationRevoked.identifier(invitation))).toBe(
      `${invitation.invitation_id}#revoked`,
    )
  })

  it('OtpConsumed is told apart by otp_id and consumed', () => {
    const otp = otpEventDataSchema.parse(mockOtp())

    expect(eventIdentifier(...OtpConsumed.identifier(otp))).toBe(
      `${otp.otp_id}#consumed`,
    )
  })

  it('OtpCreated is told apart by otp_id', () => {
    const otp = otpEventDataSchema.parse(mockOtp())

    expect(eventIdentifier(...OtpCreated.identifier(otp))).toBe(
      `${otp.otp_id}`,
    )
  })

  it('RoleCreated is told apart by role_id', () => {
    const role = mockRole()

    expect(eventIdentifier(...RoleCreated.identifier(role))).toBe(
      `${role.role_id}`,
    )
  })

  it('SessionCreated is told apart by session_id', () => {
    const session = mockSession()

    expect(eventIdentifier(...SessionCreated.identifier(session))).toBe(
      `${session.session_id}`,
    )
  })

  it('SessionRevoked is told apart by session_id and revoked', () => {
    const session = mockSession()

    expect(eventIdentifier(...SessionRevoked.identifier(session))).toBe(
      `${session.session_id}#revoked`,
    )
  })

  it('UserCreated is told apart by user_id', () => {
    const user = mockUser()

    expect(eventIdentifier(...UserCreated.identifier(user))).toBe(
      `${user.user_id}`,
    )
  })

  it('UserRoleCreated is told apart by user_role_id', () => {
    const userRole = mockUserRole()

    expect(eventIdentifier(...UserRoleCreated.identifier(userRole))).toBe(
      `${userRole.user_role_id}`,
    )
  })

// turystack:if sign_in_social
  it('UserSocialIdentityCreated is told apart by user_social_identity_id', () => {
    const userSocialIdentity = mockUserSocialIdentity()

    expect(eventIdentifier(...UserSocialIdentityCreated.identifier(userSocialIdentity))).toBe(
      `${userSocialIdentity.user_social_identity_id}`,
    )
  })

  it('UserSocialIdentityDeleted is told apart by user_social_identity_id', () => {
    const userSocialIdentity = mockUserSocialIdentity()

    expect(eventIdentifier(...UserSocialIdentityDeleted.identifier(userSocialIdentity))).toBe(
      `${userSocialIdentity.user_social_identity_id}`,
    )
  })

// turystack:end
})
