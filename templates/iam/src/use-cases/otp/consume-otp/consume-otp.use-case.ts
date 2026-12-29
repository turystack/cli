import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
import {
  InjectRepository,
  outsideTransaction,
  type Repository,
} from '@turystack/nestjs-database'
import { PublisherService } from '@turystack/nestjs-events/publisher'

// turystack:if account_code
import {
  Otp,
  OtpConsumed,
} from '@/entities/otp/index.js'
// turystack:else
import { iamExceptions } from '@/support/iam.exceptions.js'
import { OtpConsumed } from '@/entities/otp/index.js'
// turystack:end
import { User } from '@/entities/user/index.js'
// turystack:if contact_code
import type { ConsumedOtp, ConsumeOtpInput, ConsumeOtpOptions, ConsumeSignUpOtpInput } from '@/use-cases/otp/consume-otp/consume-otp.types.js'
// turystack:else
import type { ConsumeOtpInput, ConsumeOtpOptions } from '@/use-cases/otp/consume-otp/consume-otp.types.js'
// turystack:end

// Each try is counted outside the caller's transaction, so a refusal's rollback keeps it.
@Injectable()
export class ConsumeOtpUseCase {
  constructor(
    @InjectRepository('iam_otp')
    private readonly otpRepository: Repository<'iam_otp'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

// turystack:if contact_code
  async execute<Input extends ConsumeOtpInput | ConsumeSignUpOtpInput>(
    input: Input,
    options: ConsumeOtpOptions,
  ): Promise<ConsumedOtp<Input>> {
// turystack:else
  async execute(input: ConsumeOtpInput, options: ConsumeOtpOptions): Promise<{
    user_id: User['user_id']
  }> {
// turystack:end
    const now = this.clockService.now()
// turystack:if phone_proof
    const target = User.normalizeIdentifier(input.target)
// turystack:else
    const target = User.normalizeEmail(input.target)
// turystack:end
// turystack:if account_code
    const refusal = Otp.refusalOf(input.purpose)
// turystack:else
    const refusal = new iamExceptions.verificationFailed()
// turystack:end
    const otp = await this.otpRepository.findFirst({ reader: options.reader,
      orderBy: (fields, { desc }) => desc(fields.created_at),
      where: (fields, { and, eq, isNull }) =>
        and(
          eq(fields.purpose, input.purpose),
          eq(fields.target, target),
          isNull(fields.consumed_at),
        ),
// turystack:if account_code
      with: {
        user: {
          columns: {
// turystack:if email
            email: true,
// turystack:end
// turystack:if phone_proof
            phone: true,
// turystack:end
          },
        },
      },
// turystack:end
    })
    const someoneElses =
      input.user_id !== undefined && otp?.user_id !== input.user_id
// turystack:if account_code
// turystack:if phone_proof || contact_code || !phone
    const goesToHeldContact = Otp.goesToHeldContact(input.purpose)
// turystack:else
    const goesToHeldEmail = Otp.goesToHeldEmail(input.purpose)
    const retargeted = goesToHeldEmail && otp?.user?.email !== target
// turystack:end
// turystack:if email_proof && phone_proof
    const heldContacts = [
      otp?.user?.email,
      otp?.user?.phone,
    ]
    const retargeted = goesToHeldContact && !heldContacts.includes(target)
// turystack:end
// turystack:if phone_proof && !email_proof
    const retargeted = goesToHeldContact && otp?.user?.phone !== target
// turystack:end
// turystack:if contact_code && !phone_proof || !phone
    const retargeted = goesToHeldContact && otp?.user?.email !== target
// turystack:end

    if (!otp || someoneElses || retargeted) {
      throw refusal
    }
// turystack:else

    if (!otp || someoneElses) {
      throw refusal
    }
// turystack:end

    const userId = otp.user_id

// turystack:if contact_code
    const opensAccount = input.purpose === 'sign_up'

    // A code no account held the target of was never sent to anyone, but at a sign-up.
    if (userId === null && !opensAccount) {
      throw refusal
    }
// turystack:else
    // A code no account held the target of was never sent to anyone.
    if (userId === null) {
      throw refusal
    }
// turystack:end

    otp.checkIfUsable(now)

    const otpAttemptsCounted = await outsideTransaction(() =>
      this.otpRepository.updateMany({ reader: options.reader,
        data: {
          attempts: otp.attempts + 1,
        },
        where: (fields, { and, eq, isNull }) =>
          and(
            eq(fields.otp_id, otp.otp_id),
            eq(fields.attempts, otp.attempts),
            isNull(fields.consumed_at),
          ),
      }),
    )
    const codeMatches = await otp.verifyCode(input.code)

    if (otpAttemptsCounted.length === 0 || !codeMatches) {
      throw refusal
    }

    const otpsConsumed = await this.otpRepository.updateMany({ reader: options.reader,
      data: {
        consumed_at: now,
      },
      where: (fields, { and, eq, isNull }) =>
        and(eq(fields.otp_id, otp.otp_id), isNull(fields.consumed_at)),
    })

    if (otpsConsumed.length === 0) {
      throw refusal
    }

    for (const row of otpsConsumed) {
      this.publisherService.publish(OtpConsumed, {
        ...row,
        user_id: userId,
      })
    }

// turystack:if contact_code
    // Only a sign-up's code belongs to nobody, which the refusals above guarantee.
    return {
      user_id: userId,
    } as ConsumedOtp<Input>
// turystack:else
    return {
      user_id: userId,
    }
// turystack:end
  }
}
