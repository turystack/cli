import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
import {
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { advisoryLock } from '@turystack/nestjs-database/postgresql'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'
import { NotificationService } from '@turystack/nestjs-notifications'

import { codeTopic } from '@/notifications/code.topic.js'
import {
  Otp,
  OtpCreated,
  type OtpDispatch,
} from '@/entities/otp/index.js'
import type { CreateOtpInput, CreateOtpOptions } from '@/use-cases/otp/create-otp/create-otp.types.js'

@Injectable()
export class CreateOtpUseCase {
  constructor(
    @InjectRepository('iam_otp')
    private readonly otpRepository: Repository<'iam_otp'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
    @Inject(NotificationService)
    private readonly notificationService: NotificationService,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  // Every request is recorded, whether or not an account holds the target: the limits and the resend wait count them alike, and the answer never tells which.
  @Transactional()
  async execute(input: CreateOtpInput, options: CreateOtpOptions): Promise<OtpDispatch> {
// turystack:if email_proof && phone_proof
    const channel = Otp.channelOf(input.target)
// turystack:end
// turystack:if email_proof && !phone_proof
    const channel = 'email'
// turystack:end
// turystack:if !email_proof
    const channel = 'whatsapp'
// turystack:end
    const now = this.clockService.now()
    const since = Otp.issueWindowStart(input.purpose, now)

    // Held to the commit: the first codes to a target have no row yet to lock.
    await advisoryLock('iam_otp', `${input.purpose}:${input.target}`)

    const issued = await this.otpRepository.findMany({ reader: options.reader,
      columns: {
        created_at: true,
      },
      orderBy: (fields, { asc }) => asc(fields.created_at),
      where: (fields, { and, eq, gt }) =>
        and(
          eq(fields.purpose, input.purpose),
          eq(fields.target, input.target),
          gt(fields.created_at, since),
        ),
    })

    Otp.checkIfCanIssue(
      input.purpose,
      issued.map((row) => row.created_at),
      now,
    )

    const code = Otp.generateCode()

    const otpCreated = await this.otpRepository.insert({
      attempts: 0,
      channel,
      code_hash: await Otp.hash(code),
      created_at: now,
      expires_at: Otp.expiryFrom(now),
      purpose: input.purpose,
      target: input.target,
      user_id: input.user_id,
    }, { reader: options.reader })

    const dispatch = Otp.dispatchOf(channel, input.target, now)

// turystack:if contact_code
    const reachesNobody = !('locale' in input)

    if (reachesNobody) {
      return dispatch
    }

    this.publisherService.publish(OtpCreated, otpCreated)
    // Keyed by the OTP row: each code requested is a new fact.
    this.notificationService.send(codeTopic, {
      identifier: eventIdentifier(otpCreated.otp_id),
// turystack:else
    if (input.user_id === null) {
      return dispatch
    }

    this.publisherService.publish(OtpCreated, {
      ...otpCreated,
      user_id: input.user_id,
    })
    // Keyed by the OTP row: each code requested is a new fact.
    this.notificationService.send(codeTopic, {
      identifier: eventIdentifier(otpCreated.otp_id),
// turystack:end
      payload: {
        code,
        purpose: input.purpose,
      },
      recipient_contacts: [
// turystack:if email_proof && phone_proof
        channel === 'whatsapp'
          ? {
              locale: input.locale,
              phone: input.target,
            }
          : {
              email: input.target,
              locale: input.locale,
            },
// turystack:end
// turystack:if email_proof && !phone_proof
        {
          email: input.target,
          locale: input.locale,
        },
// turystack:end
// turystack:if !email_proof
        {
          locale: input.locale,
          phone: input.target,
        },
// turystack:end
      ],
    })

    return dispatch
  }
}
