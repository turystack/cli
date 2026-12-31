import type { z } from 'zod'

// turystack:if sign_in_social
import { Entity, EntityOf, verdicts } from '@turystack/entity'
// turystack:else
import { Entity, EntityOf } from '@turystack/entity'
// turystack:end
// turystack:if sign_in_social
import { toPersonName } from '@turystack/fields'
// turystack:end

// turystack:if sign_in_password
import { hash, verify } from '@/support/crypto/iam.hash.js'
// turystack:end
import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  DEFAULT_TIME_ZONE,
// turystack:if sign_in_password
  SIGN_IN_FAILURE_LIMIT,
  SIGN_IN_LOCK_MINUTES,
// turystack:end
} from '@/entities/user/user.constants.js'
import { userSchema } from '@/entities/user/user.schema.js'
// turystack:if company && sign_up_email_code || company && sign_up_form && sign_up_phone_code
import type { SignUpContacts } from '@/entities/user/user.types.js'
// turystack:end
// turystack:if sign_in_social
import type {
  LinkedSocialIdentity,
  UserSocialIdentityProfile,
} from '@/entities/user-social-identity/user-social-identity.types.js'
// turystack:end

type Row = z.infer<typeof userSchema>

@Entity('iam.user')
export class User extends EntityOf(userSchema) {
// turystack:if email && !email_proof
  edit(
    changes: Partial<
      Pick<Row, 'avatar_url' | 'email' | 'locale' | 'name' | 'time_zone'>
    >,
  ): void {
    if (changes.email !== undefined) {
      this.email = changes.email
      this.email_verified_at = null
    }

// turystack:end
// turystack:if phone && !phone_proof
  edit(
    changes: Partial<
      Pick<Row, 'avatar_url' | 'locale' | 'name' | 'phone' | 'time_zone'>
    >,
  ): void {
// turystack:end
// turystack:if email_proof && phone_proof || email_proof && !phone || !email
  edit(
    changes: Partial<Pick<Row, 'avatar_url' | 'locale' | 'name' | 'time_zone'>>,
  ): void {
// turystack:end
    if (changes.avatar_url !== undefined) {
      this.avatar_url = changes.avatar_url
    }

    if (changes.locale !== undefined) {
      this.locale = changes.locale
    }

    if (changes.name !== undefined) {
      this.name = changes.name
    }

// turystack:if phone && !phone_proof
    if (changes.phone !== undefined) {
      this.phone = changes.phone
    }

// turystack:end
    if (changes.time_zone !== undefined) {
      this.time_zone = changes.time_zone
    }
  }

  // The storage keeps the photo in the person's own folder, under the last name of its address.
  avatarKey(): string | null {
    const fileName = this.avatar_url?.split('/').at(-1)

    return fileName === undefined
      ? null
      : `users/${this.user_id}/user-avatar/${this.user_id}/${fileName}`
  }

// turystack:if sign_in_password
  hasPassword(): boolean {
    return this.password_hash !== null
  }

// turystack:end
// turystack:if email
  isEmailVerified(): boolean {
    return this.email_verified_at !== null
  }

// turystack:end
// turystack:if phone
  isPhoneVerified(): boolean {
    return this.phone_verified_at !== null
  }

// turystack:end
// turystack:if sign_in_password
  isSignInLocked(now: Date): boolean {
    const unlocksAt = this.sign_in_unlocks_at?.getTime() ?? 0

    return unlocksAt > now.getTime()
  }

  checkIfCanSignInWithPassword(now: Date): void {
    const hasPassword = this.hasPassword()

    if (!hasPassword) {
      throw new iamExceptions.invalidCredentials()
    }

    const locked = this.isSignInLocked(now)

    // Refused as a wrong password is, so a lock never tells that the address holds an account.
    if (locked) {
      throw new iamExceptions.invalidCredentials()
    }
  }

  // A sign-in proved before the password changed or was dropped opens nothing after it.
  checkIfProvedSince(passwordChangedAt: Date | null): void {
    const unchanged =
      this.password_changed_at?.getTime() === passwordChangedAt?.getTime()

    if (!unchanged) {
      throw new iamExceptions.invalidCredentials()
    }
  }

  verifyCredential(password: string): Promise<boolean> {
    return verify(password, this.password_hash)
  }

  // A lapsed lock starts the count again, so one old failure never re-locks.
  failedSignIn(now: Date): Pick<
    Row,
    'failed_sign_in_attempts' | 'sign_in_unlocks_at'
  > {
    const locked = this.isSignInLocked(now)
    const lapsed = this.sign_in_unlocks_at !== null && !locked
    const attempts = (lapsed ? 0 : this.failed_sign_in_attempts) + 1
    const reached = attempts >= SIGN_IN_FAILURE_LIMIT

    return {
      failed_sign_in_attempts: attempts,
      sign_in_unlocks_at: reached
        ? new Date(now.getTime() + SIGN_IN_LOCK_MINUTES * 60_000)
        : null,
    }
  }

  async checkIfCanChangePassword(current: string | undefined): Promise<void> {
    const hasPassword = this.hasPassword()

    if (!hasPassword) {
      return
    }

    if (current === undefined) {
      throw new iamExceptions.currentPasswordIncorrect()
    }

    const currentMatches = await this.verifyCredential(current)

    if (!currentMatches) {
      throw new iamExceptions.currentPasswordIncorrect()
    }
  }

// turystack:end
// turystack:if email_proof
  // A new address is another one: the same one, written any other way, changes nothing.
  checkIfCanChangeEmailTo(email: string): void {
// turystack:if contact_claim
    // One the team typed is still to be proved.
    const unchanged =
      User.normalizeEmail(email) === this.email && this.isEmailVerified()
// turystack:else
    const unchanged = User.normalizeEmail(email) === this.email
// turystack:end

    if (unchanged) {
      throw new iamExceptions.emailUnchanged()
    }
  }

  // The new address was proved by the code sent to it, so it is held verified.
  emailChangeTo(email: string, now: Date): Pick<Row, 'email' | 'email_verified_at'> {
    return {
      email: User.normalizeEmail(email),
      email_verified_at: now,
    }
  }

// turystack:end
// turystack:if phone_proof
  checkIfCanChangePhoneTo(phone: string): void {
// turystack:if contact_claim
    // One the team typed is still to be proved.
    const unchanged = phone === this.phone && this.isPhoneVerified()
// turystack:else
    const unchanged = phone === this.phone
// turystack:end

    if (unchanged) {
      throw new iamExceptions.phoneUnchanged()
    }
  }

  // The new number was proved by the code sent to it, so it is held verified.
  phoneChangeTo(
    phone: string,
    now: Date,
  ): {
    phone: string
    phone_verified_at: Date
  } {
    return {
      phone,
      phone_verified_at: now,
    }
  }

// turystack:end
// turystack:if sign_in_social
  // Without another way in, unlinking would shut the person out of their own account.
  checkIfCanUnlinkSocialIdentity(linked: number): void {
    const waysIn = [
      linked > 1,
// turystack:if sign_in_password
      this.hasPassword(),
// turystack:end
// turystack:if sign_in_email_code
      this.isEmailVerified(),
// turystack:end
// turystack:if sign_in_phone_code
      this.isPhoneVerified(),
// turystack:end
    ]
    const hasAnotherWayIn = waysIn.includes(true)

    if (!hasAnotherWayIn) {
      throw new iamExceptions.lastSignInMethod()
    }
  }

  describeSocialIdentities(identities: readonly LinkedSocialIdentity[]) {
    const can = verdicts({
      unlink: () => this.checkIfCanUnlinkSocialIdentity(identities.length),
    })

    return identities.map((identity) => ({
      can,
      created_at: identity.created_at,
      provider: identity.provider,
      provider_email: identity.provider_email,
      user_social_identity_id: identity.user_social_identity_id,
    }))
  }

// turystack:end
  describe() {
    return {
      created_at: this.created_at,
// turystack:if email
      email: this.email,
      email_verified: this.isEmailVerified(),
// turystack:end
      last_signed_in_at: this.last_signed_in_at,
      locale: this.locale,
      name: this.name,
// turystack:if phone
      phone: this.phone,
      phone_verified: this.isPhoneVerified(),
// turystack:end
      user_id: this.user_id,
    }
  }

// turystack:if sign_in_password
  static hash(password: string): Promise<string> {
    return hash(password)
  }

// turystack:end
  static timeZoneOf(reported: string | undefined): string {
    return reported ?? DEFAULT_TIME_ZONE
  }

// turystack:if company && sign_up_email_code || company && sign_up_form && sign_up_phone_code
  // The one account a sign-up may reuse: a code of this sign-up proved a contact it already held proved, and nothing else typed is somebody else's.
  static provedBySignUp(
    holders: readonly User[],
    typed: SignUpContacts,
// turystack:if sign_in_password
    now: Date,
// turystack:end
  ): User | undefined {
    const [holder, somebodyElse] = holders

    if (!holder || somebodyElse) {
      return undefined
    }

// turystack:if sign_up_email_code
    const emailVerified = holder.isEmailVerified()
    const sameEmail = holder.email === User.normalizeEmail(typed.email)
    const provedByEmail = emailVerified && sameEmail
// turystack:end
// turystack:if sign_up_phone_code
    const phoneVerified = holder.isPhoneVerified()
    const provedByPhone = phoneVerified && holder.phone === typed.phone
// turystack:end
// turystack:if sign_up_email_code && sign_up_phone_code
    const proved = provedByEmail || provedByPhone
// turystack:end
// turystack:if sign_up_email_code && !sign_up_phone_code
    const proved = provedByEmail
// turystack:end
// turystack:if !sign_up_email_code && sign_up_phone_code
    const proved = provedByPhone
// turystack:end
// turystack:if sign_in_password
    const locked = holder.isSignInLocked(now)

    return proved && !locked ? holder : undefined
// turystack:else

    return proved ? holder : undefined
// turystack:end
  }

// turystack:end
  static normalizeEmail(email: string): string {
    return email.trim().toLowerCase()
  }

// turystack:if phone_proof
// turystack:if email_proof
  static isEmail(identifier: string): boolean {
    return identifier.includes('@')
  }

  static normalizeIdentifier(identifier: string): string {
    const isEmail = User.isEmail(identifier)

    return isEmail ? User.normalizeEmail(identifier) : identifier.trim()
  }

// turystack:else
  static normalizeIdentifier(identifier: string): string {
    return identifier.trim()
  }

// turystack:end
// turystack:end
// turystack:if sign_in_social
// turystack:if email_required
  // An account opens only at an address its provider vouches for: any other may be somebody else's.
  static socialAccountOf(profile: UserSocialIdentityProfile): Pick<Row, 'email' | 'name'> {
    const { email } = profile

    if (!profile.email_verified || email === null) {
      throw new iamExceptions.providerEmailUnverified()
    }

    const [mailbox = ''] = email.split('@')

    return {
      email: User.normalizeEmail(email),
      // Other people read the name, so the address itself never becomes one.
      name:
        toPersonName(profile.name ?? '') ??
        toPersonName(mailbox) ??
        profile.provider,
    }
  }
// turystack:end
// turystack:if email && !email_required
  // Only an address the provider vouches for is kept: any other may be somebody else's.
  static socialAccountOf(profile: UserSocialIdentityProfile): Pick<Row, 'email' | 'name'> {
    const email = profile.email_verified ? profile.email : null
    const [mailbox = ''] = (email ?? '').split('@')

    return {
      email: email === null ? null : User.normalizeEmail(email),
      // Other people read the name, so the address itself never becomes one.
      name:
        toPersonName(profile.name ?? '') ??
        toPersonName(mailbox) ??
        profile.provider,
    }
  }
// turystack:end
// turystack:if !email
  static socialAccountOf(profile: UserSocialIdentityProfile): Pick<Row, 'name'> {
    return {
      name: toPersonName(profile.name ?? '') ?? profile.provider,
    }
  }
// turystack:end
// turystack:end
}
