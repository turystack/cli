import { randomInt } from 'node:crypto'

import { retryAfter } from '@turystack/exceptions'
import { Entity, EntityOf } from '@turystack/entity'

import { hash, verify } from '@/support/crypto/iam.hash.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import {
// turystack:if account_code && email_proof && phone_proof
  ACCOUNT_CODE_CHANNELS,
// turystack:end
  CODE_TIME_TO_LIVE_MINUTES,
  MAX_OTP_ATTEMPTS,
// turystack:if account_code && phone_proof || account_code && contact_code || account_code && !phone
  NEW_CONTACT_PURPOSES,
// turystack:end
  OTP_CODE_LENGTH,
  OTP_ISSUE_LIMITS,
  OTP_RESEND_WAIT_SECONDS,
} from '@/entities/otp/otp.constants.js'
import { otpSchema } from '@/entities/otp/otp.schema.js'
import type {
  OtpChannel,
  OtpDispatch,
  OtpPurpose,
} from '@/entities/otp/otp.types.js'

@Entity('iam.otp')
export class Otp extends EntityOf(otpSchema) {
  isSpent(): boolean {
    return this.consumed_at !== null || this.attempts >= MAX_OTP_ATTEMPTS
  }

  hasExpired(now: Date): boolean {
    return this.expires_at.getTime() <= now.getTime()
  }

  isUsable(now: Date): boolean {
    const spent = this.isSpent()
    const expired = this.hasExpired(now)

    return !spent && !expired
  }

  checkIfUsable(now: Date): void {
    const usable = this.isUsable(now)

    if (!usable) {
// turystack:if account_code
      throw Otp.refusalOf(this.purpose)
// turystack:else
      throw new iamExceptions.verificationFailed()
// turystack:end
    }
  }

  verifyCode(code: string): Promise<boolean> {
    return verify(code, this.code_hash)
  }

  static generateCode(): string {
    return String(randomInt(0, 10 ** OTP_CODE_LENGTH)).padStart(
      OTP_CODE_LENGTH,
      '0',
    )
  }

  static hash(code: string): Promise<string> {
    return hash(code)
  }

  static expiryFrom(now: Date): Date {
    return new Date(now.getTime() + CODE_TIME_TO_LIVE_MINUTES * 60_000)
  }

// turystack:if account_code
// turystack:if phone_proof || contact_code || !phone
  // A code for a new contact goes where the person is not reached yet; every other one, to a contact they hold.
  static goesToHeldContact(purpose: OtpPurpose): boolean {
    return !NEW_CONTACT_PURPOSES.includes(purpose)
  }
// turystack:else
  // A code for a new address goes where the person is not reached yet; every other one, to the address they hold.
  static goesToHeldEmail(purpose: OtpPurpose): boolean {
    return purpose !== 'email_change'
  }
// turystack:end

// turystack:end
// turystack:if email_proof && phone_proof
  static channelOf(target: string): OtpChannel {
    return target.includes('@') ? 'email' : 'whatsapp'
  }

// turystack:end
// turystack:if account_code && email_proof && phone_proof
  // Whether the code of an account for this purpose goes to such a contact.
  static goesTo(
    purpose: keyof typeof ACCOUNT_CODE_CHANNELS,
    target: string,
  ): boolean {
    const channels: readonly OtpChannel[] = ACCOUNT_CODE_CHANNELS[purpose]

    return channels.includes(Otp.channelOf(target))
  }

// turystack:end
  static issueWindowStart(purpose: OtpPurpose, now: Date): Date {
    const issueLimit = OTP_ISSUE_LIMITS[purpose]

    return new Date(now.getTime() - issueLimit.window_minutes * 60_000)
  }

  // `issued` is when each code of the purpose went to the target inside its window, oldest first. Refused while the last one's resend wait runs or the window is full; the 429 says when both have passed.
  static checkIfCanIssue(
    purpose: OtpPurpose,
    issued: readonly Date[],
    now: Date,
  ): void {
    const issueLimit = OTP_ISSUE_LIMITS[purpose]
    const latest = issued[issued.length - 1]
    // A full window frees a slot when the oldest code that still counts leaves it.
    const oldestCounted =
      issued.length >= issueLimit.limit ? issued[issued.length - issueLimit.limit] : undefined
    const freeAt = new Date(
      Math.max(
        latest ? Otp.resendAvailableFrom(latest).getTime() : 0,
        oldestCounted ? oldestCounted.getTime() + issueLimit.window_minutes * 60_000 : 0,
      ),
    )

    if (freeAt > now) {
      throw new iamExceptions.otpLimitExceeded(retryAfter(freeAt, now))
    }
  }

  // Another code to the same target and purpose is sent only from here on: the server holds the wait the screen counts down.
  static resendAvailableFrom(issuedAt: Date): Date {
    return new Date(issuedAt.getTime() + OTP_RESEND_WAIT_SECONDS * 1000)
  }

  // Enough of the address for its owner to know it, and no more: `a•••@acme.com`, `•••• 4321`.
  static maskDestination(target: string): string {
    const [local = '', domain] = target.split('@')

    return domain === undefined
      ? `•••• ${target.slice(-4)}`
      : `${local.slice(0, 1)}•••@${domain}`
  }

  // The answer of a route that sent a code, the same whether or not one went out: it never tells who has an account.
  static dispatchOf(
    channel: OtpChannel,
    target: string,
    now: Date,
  ): OtpDispatch {
    return {
      channel,
      destination: Otp.maskDestination(target),
      expires_at: Otp.expiryFrom(now),
      resend_available_at: Otp.resendAvailableFrom(now),
    }
  }
// turystack:if account_code

  // A code that proves a contact fails as a verification; one that signs in fails as a code.
  static refusalOf(purpose: OtpPurpose): Error {
// turystack:if phone_proof || contact_code || !phone
    const verifies =
// turystack:if email_verification
      purpose === 'email_verification' ||
// turystack:end
      NEW_CONTACT_PURPOSES.includes(purpose)
// turystack:else
    const verifies =
      purpose === 'email_change' ||
// turystack:if email_verification
      purpose === 'email_verification' ||
// turystack:end
      purpose === 'phone_verification'
// turystack:end

    return verifies
      ? new iamExceptions.verificationFailed()
      : new iamExceptions.invalidCode()
  }
// turystack:end
}
