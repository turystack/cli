// turystack:file-if email_proof
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { mockOtp } from '@/entities/otp/index.js'
import { mockUser, mockUserContacts, type User } from '@/entities/user/index.js'
import { ConfirmEmailChangeOrchestrator } from '@/orchestrators/user/confirm-email-change/index.js'
import { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'
import { ChangeUserEmailUseCase } from '@/use-cases/user/change-user-email/index.js'
import { ContextModule } from '@turystack/nestjs-context'
import type { Repository } from '@turystack/nestjs-database'
import { NotificationService } from '@turystack/nestjs-notifications'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { emailChangedTopic } from '@/notifications/email-changed.topic.js'
import { RequestEmailChangeOrchestrator } from '@/orchestrators/user/request-email-change/index.js'
import { CreateOtpUseCase } from '@/use-cases/otp/create-otp/index.js'
import { GetUserUseCase } from '@/use-cases/user/get-user/index.js'
// turystack:if !account_form
import { mockUserSocialIdentityProfile } from '@/entities/user-social-identity/index.js'
// turystack:end
import { CreateUserUseCase } from '@/use-cases/user/create-user/index.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'

const SYSTEM = {
  reader: systemReader(),
}

function ownReader(userId: string) {
  return {
    reader: {
      kind: 'person' as const,
      user_id: userId,
    },
  }
}


const USER_ID: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'

function confirmEmailChange(refused = false) {
  const changed = mockUser({
    email: 'ana.nova@acme.test',
  })
  const consumeCode = {
    execute: refused
      ? vi.fn().mockRejectedValue(new iamExceptions.verificationFailed())
      : vi.fn().mockResolvedValue(
          mockOtp({
            purpose: 'email_change',
          }),
        ),
  }
  const changeEmail = {
    execute: vi.fn().mockResolvedValue(changed),
  }

  return {
    changeEmail,
    changed,
    consumeCode,
    orchestrator: new ConfirmEmailChangeOrchestrator(
      consumeCode as unknown as ConsumeOtpUseCase,
      changeEmail as unknown as ChangeUserEmailUseCase,
    ),
  }
}

const input: Parameters<ConfirmEmailChangeOrchestrator['execute']>[0] = {
  code: '482913',
  email: 'ana.nova@acme.test',
  user_id: USER_ID,
}

describe('ConfirmEmailChangeOrchestrator', () => {
  it('spends the person’s own code sent to the new address, then holds that address', async () => {
    const { changeEmail, changed, consumeCode, orchestrator } =
      confirmEmailChange()

    await expect(orchestrator.execute(input, ownReader(input.user_id))).resolves.toBe(changed)
    expect(consumeCode.execute).toHaveBeenCalledWith({
      code: '482913',
      purpose: 'email_change',
      target: 'ana.nova@acme.test',
      user_id: USER_ID,
    }, ownReader(USER_ID))
    expect(changeEmail.execute).toHaveBeenCalledWith({
      email: 'ana.nova@acme.test',
      user_id: USER_ID,
    }, ownReader(USER_ID))
  })

  it('changes nothing when the code is refused', async () => {
    const { changeEmail, orchestrator } = confirmEmailChange(true)

    await expect(orchestrator.execute(input, ownReader(input.user_id))).rejects.toThrow(
      iamExceptions.verificationFailed,
    )
    expect(changeEmail.execute).not.toHaveBeenCalled()
  })
})

describe(
  'changing the e-mail, on the database',
  {
    meta: {
      committed: true,
    },
  },
  () => {
  const notificationService = {
    send: vi.fn(),
  }

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ChangeUserEmailUseCase,
      ConfirmEmailChangeOrchestrator,
      ConsumeOtpUseCase,
      GetUserUseCase,
      CreateUserUseCase,
      CreateOtpUseCase,
      RequestEmailChangeOrchestrator,
      {
        provide: NotificationService,
        useValue: notificationService,
      },
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let userRepository: Repository<'iam_user'>
  let ana: User


  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    userRepository = database.repository('iam_user')

    notificationService.send.mockReset()
    ana = await database.get(CreateUserUseCase).execute({
      ...mockUserContacts('ana@acme.test'),
// turystack:if account_form
      email: 'ana@acme.test',
// turystack:if email_required
      email_verified: true,
// turystack:end
// turystack:end
      locale: 'en',
// turystack:if account_form
      name: 'Ana Ribeiro',
// turystack:if sign_in_password
      password: 'Sup3rSecret!23',
// turystack:end
// turystack:else
      social_identity: mockUserSocialIdentityProfile('ana@acme.test', 'Ana Ribeiro'),
// turystack:end
    }, SYSTEM)
  })

  async function codeSentFor(email: string): Promise<string> {
    await database.get(RequestEmailChangeOrchestrator).execute({
      email,
      user_id: ana.user_id,
    }, ownReader(ana.user_id))

    const [, sent] = notificationService.send.mock.calls.at(-1) ?? []
    const target = email.trim().toLowerCase()
    const [otp] = (await database.repository('iam_otp').findMany(SYSTEM))
      .filter((row) => row.target === target)
      .sort((a, b) => b.created_at.getTime() - a.created_at.getTime())

    expect(sent?.recipient_contacts).toEqual([
      {
        email: target,
        locale: 'en',
      },
    ])
    // The confirmation code e-mail is keyed by the OTP row it sent.
    expect(sent?.identifier).toBe(otp?.otp_id)

    return sent.payload.code
  }

  databaseTest('moves the account to the address the code proved, verified, and tells both addresses after the commit', async () => {
    const code = await codeSentFor('Ana.Nova@acme.test')

    notificationService.send.mockReset()

    const changed = await database.get(ConfirmEmailChangeOrchestrator).execute({
      code,
      email: 'ana.nova@acme.test',
      user_id: ana.user_id,
    }, ownReader(ana.user_id))

    expect(changed.email).toBe('ana.nova@acme.test')
    expect(changed.isEmailVerified()).toBe(true)
    await expect(userRepository.findById(ana.user_id, SYSTEM)).resolves.toMatchObject({
      email: 'ana.nova@acme.test',
    })
    // The change the write persisted, once, to both addresses.
    expect(notificationService.send.mock.calls).toEqual([
      [
        emailChangedTopic,
        {
          identifier: `${ana.user_id}#${changed.updated_at.toISOString()}`,
          payload: {
            email: 'ana.nova@acme.test',
          },
          recipient_contacts: [
            {
              email: 'ana@acme.test',
              locale: 'en',
            },
            {
              email: 'ana.nova@acme.test',
              locale: 'en',
            },
          ],
        },
      ],
    ])
  })

  databaseTest('takes the code once: the same code a second time is a failed verification', async () => {
    const code = await codeSentFor('ana.nova@acme.test')
    const confirm = {
      code,
      email: 'ana.nova@acme.test',
      user_id: ana.user_id,
    }

    await database.get(ConfirmEmailChangeOrchestrator).execute(confirm, ownReader(ana.user_id))

    await expect(
      database.get(ConfirmEmailChangeOrchestrator).execute(confirm, ownReader(ana.user_id)),
    ).rejects.toThrow(iamExceptions.verificationFailed)
  })

  databaseTest('refuses an address another account holds once it is proved, and keeps the old one', async () => {
    await database.get(CreateUserUseCase).execute({
      ...mockUserContacts('bia@acme.test'),
// turystack:if account_form
      email: 'bia@acme.test',
// turystack:if email_verification && sign_up_phone_code
      email_verified: true,
// turystack:end
// turystack:end
      locale: 'en',
// turystack:if account_form
      name: 'Bia Souza',
// turystack:if sign_in_password
      password: 'Sup3rSecret!23',
// turystack:end
// turystack:else
      social_identity: mockUserSocialIdentityProfile('bia@acme.test', 'Bia Souza'),
// turystack:end
    }, SYSTEM)

    const code = await codeSentFor('bia@acme.test')

    await expect(
      database.get(ConfirmEmailChangeOrchestrator).execute({
        code,
        email: 'bia@acme.test',
        user_id: ana.user_id,
      }, ownReader(ana.user_id)),
    ).rejects.toThrow(iamExceptions.emailTaken)
    await expect(userRepository.findById(ana.user_id, SYSTEM)).resolves.toMatchObject({
      email: 'ana@acme.test',
    })
  })

  databaseTest('refuses a code sent to one new address for another', async () => {
    const code = await codeSentFor('ana.nova@acme.test')

    await expect(
      database.get(ConfirmEmailChangeOrchestrator).execute({
        code,
        email: 'ana.outra@acme.test',
        user_id: ana.user_id,
      }, ownReader(ana.user_id)),
    ).rejects.toThrow(iamExceptions.verificationFailed)
  })
  },
)
