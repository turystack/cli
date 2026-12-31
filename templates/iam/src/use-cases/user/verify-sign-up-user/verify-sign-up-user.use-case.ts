// turystack:file-if company && sign_up_email_code || company && sign_up_form && sign_up_phone_code
// turystack:if sign_in_password
import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
// turystack:else
import { Injectable } from '@nestjs/common'

// turystack:end
import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { User } from '@/entities/user/index.js'
import type { VerifySignUpUserInput, VerifySignUpUserOptions } from '@/use-cases/user/verify-sign-up-user/verify-sign-up-user.types.js'

// Asked only after the codes were consumed: before that, whose contact it is stays unsaid.
@Injectable()
export class VerifySignUpUserUseCase {
  constructor(
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
// turystack:if sign_in_password
    @Inject(ClockService)
    private readonly clockService: ClockService,
// turystack:end
  ) {}

  async execute(input: VerifySignUpUserInput, options: VerifySignUpUserOptions): Promise<User | undefined> {
// turystack:if email_required
    const email = User.normalizeEmail(input.email)
// turystack:end
    const holders = await this.userRepository.findMany({ reader: options.reader,
// turystack:if email_required && phone_required
// turystack:if email_verification && sign_up_phone_code
      // An address nobody proved says nothing about whose account it is.
      where: (fields, { and, eq, isNotNull, or }) =>
        or(
          and(eq(fields.email, email), isNotNull(fields.email_verified_at)),
          eq(fields.phone, input.phone),
        ),
// turystack:else
      where: (fields, { eq, or }) =>
        or(eq(fields.email, email), eq(fields.phone, input.phone)),
// turystack:end
// turystack:end
// turystack:if email_required && !phone_required
      where: (fields, { eq }) => eq(fields.email, email),
// turystack:end
// turystack:if !email_required
      where: (fields, { eq }) => eq(fields.phone, input.phone),
// turystack:end
    })

// turystack:if sign_in_password
    return User.provedBySignUp(holders, input, this.clockService.now())
// turystack:else
    return User.provedBySignUp(holders, input)
// turystack:end
  }
}
