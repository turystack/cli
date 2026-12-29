// turystack:file-if sign_in_password
import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
import {
  InjectRepository,
  outsideTransaction,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  User,
  UserLastSignInChanged,
  UserSignInFailed,
} from '@/entities/user/index.js'
import type { VerifyUserPasswordInput, VerifyUserPasswordOptions } from '@/use-cases/user/verify-user-password/verify-user-password.types.js'

@Injectable()
export class VerifyUserPasswordUseCase {
  constructor(
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  async execute(input: VerifyUserPasswordInput, options: VerifyUserPasswordOptions): Promise<User> {
    const now = this.clockService.now()
// turystack:if phone_proof
    const identifier = User.normalizeIdentifier(input.identifier)
// turystack:end
// turystack:if email_proof && phone_proof
    const isEmail = User.isEmail(identifier)
// turystack:end
    const user = await this.userRepository.findFirst({ reader: options.reader,
// turystack:if email_proof && phone_proof && !email_verification || email_proof && phone_proof && !sign_up_phone_code
      where: (fields, { eq }) =>
        isEmail ? eq(fields.email, identifier) : eq(fields.phone, identifier),
// turystack:end
// turystack:if email_verification && sign_up_phone_code
      // An address nobody proved says nothing about whose account it is.
      where: (fields, { and, eq, isNotNull }) =>
        isEmail
          ? and(eq(fields.email, identifier), isNotNull(fields.email_verified_at))
          : eq(fields.phone, identifier),
// turystack:end
// turystack:if phone_proof && !email_proof
      where: (fields, { eq }) => eq(fields.phone, identifier),
// turystack:end
// turystack:if !phone_proof
      where: (fields, { eq }) =>
        eq(fields.email, User.normalizeEmail(input.email)),
// turystack:end
    })

    const { password } = input

    if (password === undefined) {
      throw new iamExceptions.invalidCredentials()
    }

    const passwordHash = user?.password_hash ?? null

    if (!user || passwordHash === null) {
      // As slow as a real one: the time taken never tells which addresses hold an account.
      await User.hash(password)

      throw new iamExceptions.invalidCredentials()
    }

    const passwordMatches = await user.verifyCredential(password)

    // After the password was checked, so a locked account takes as long to refuse as any other.
    user.checkIfCanSignInWithPassword(now)

    if (!passwordMatches) {
      // Counted apart from the caller's transaction: the refusal rolls it back.
      await outsideTransaction(() => this.countFailure(user, now, options))

      throw new iamExceptions.invalidCredentials()
    }

    return this.changeLastSignIn(user.user_id, passwordHash, now, options)
  }

  // Refused when the sign-in locked, or the password changed, while this one was being checked.
  @Transactional()
  private async changeLastSignIn(
    userId: User['user_id'],
    passwordHash: string,
    now: Date,
    options: VerifyUserPasswordOptions,
  ): Promise<User> {
    const [userLastSignInChanged] = await this.userRepository.updateMany({ reader: options.reader,
      data: {
        failed_sign_in_attempts: 0,
        last_signed_in_at: now,
        sign_in_unlocks_at: null,
      },
      where: (fields, { and, eq, isNull, lte, or }) =>
        and(
          eq(fields.user_id, userId),
          eq(fields.password_hash, passwordHash),
          or(
            isNull(fields.sign_in_unlocks_at),
            lte(fields.sign_in_unlocks_at, now),
          ),
        ),
    })

    if (!userLastSignInChanged) {
      throw new iamExceptions.invalidCredentials()
    }

    this.publisherService.publish(UserLastSignInChanged, {
      ...userLastSignInChanged,
      identifier: eventIdentifier(userLastSignInChanged.user_id, userLastSignInChanged.updated_at),
    })

    return userLastSignInChanged
  }

  // Written over the count it was read with: guesses sent together each add one, up to the lock.
  @Transactional()
  private async countFailure(
    user: User,
    now: Date,
    options: VerifyUserPasswordOptions,
  ): Promise<void> {
    let userRead: User | undefined = user

    while (userRead) {
      const userReadSignInLocked = userRead.isSignInLocked(now)

      if (userReadSignInLocked) {
        return
      }

      const attempts = userRead.failed_sign_in_attempts
      const [userSignInFailed] = await this.userRepository.updateMany({ reader: options.reader,
        data: userRead.failedSignIn(now),
        where: (fields, { and, eq }) =>
          and(
            eq(fields.user_id, user.user_id),
            eq(fields.failed_sign_in_attempts, attempts),
          ),
      })

      if (userSignInFailed) {
        this.publisherService.publish(UserSignInFailed, {
          ...userSignInFailed,
          identifier: eventIdentifier(userSignInFailed.user_id, userSignInFailed.updated_at),
        })

        return
      }

      userRead = await this.userRepository.findById(user.user_id, { reader: options.reader })
    }
  }
}
