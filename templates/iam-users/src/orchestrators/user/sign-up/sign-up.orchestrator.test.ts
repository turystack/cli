// turystack:file-if sign_up_form
import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { CUSTOMER_ROLE_KEY, mockRole } from '@/entities/role/index.js'
import { mockSignUpContacts, mockUser, mockUserContacts } from '@/entities/user/index.js'
import { mockUserRole } from '@/entities/user-role/index.js'
import { SignUpOrchestrator } from '@/orchestrators/user/sign-up/index.js'
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
// turystack:if sign_up_email_code || sign_up_phone_code
import { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'
// turystack:end
import { VerifySignUpClientUseCase } from '@/use-cases/session/verify-sign-up-client/index.js'
import { CreateUserUseCase } from '@/use-cases/user/create-user/index.js'
import { CreateUserRoleUseCase } from '@/use-cases/user-role/create-user-role/index.js'
import { ContextModule } from '@turystack/nestjs-context'
import { OAuthService } from '@turystack/nestjs-oauth'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { SeedIam } from '@/support/iam.seed.js'
import { iamTables } from '@/database.tables.js'
import { GetUserProfileUseCase } from '@/use-cases/user/get-user-profile/index.js'
import { FindAccessProfileUseCase } from '@/use-cases/user/find-access-profile/index.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'

const SYSTEM = {
  reader: systemReader(),
}

// Loaded through the use-cases this composes, which the spec stands in for.
vi.mock('__SCOPE__/oauth-clients', () => ({
  getClient: (id: string) =>
    (
      ({
        backoffice: {
          roleAudience: 'platform',
        },
        customer: {
          roleAudience: 'customer',
        },
      }) as Record<
        string,
        {
          roleAudience: 'customer' | 'platform'
        }
      >
    )[id],
}))

const ana = {
  ...mockSignUpContacts('ana@acme.test'),
  locale: 'en',
  name: 'Ana Ribeiro',
// turystack:if sign_in_password
  password: 'Sup3rSecret!23',
// turystack:end
  time_zone: 'America/Sao_Paulo',
  transaction_id: 'transaction-1',
} as const

function signUp() {
  const user = mockUser()
  const customer = mockRole({
    audience: 'customer',
    key: CUSTOMER_ROLE_KEY,
  })
  const admitSignUp = {
    execute: vi.fn().mockResolvedValue(undefined),
  }
// turystack:if sign_up_email_code || sign_up_phone_code
  const consumeCode = {
    execute: vi.fn().mockResolvedValue({
      user_id: null,
    }),
  }
// turystack:end
  const registerUser = {
    execute: vi.fn().mockResolvedValue(user),
  }
  const getShippedRole = {
    execute: vi.fn().mockResolvedValue(customer),
  }
  const createUserRole = {
    execute: vi.fn().mockResolvedValue(mockUserRole()),
  }

  return {
    admitSignUp,
// turystack:if sign_up_email_code || sign_up_phone_code
    consumeCode,
// turystack:end
    createUserRole,
    customer,
    getShippedRole,
    registerUser,
    signUp: new SignUpOrchestrator(
      admitSignUp as unknown as VerifySignUpClientUseCase,
// turystack:if sign_up_email_code || sign_up_phone_code
      consumeCode as unknown as ConsumeOtpUseCase,
// turystack:end
      registerUser as unknown as CreateUserUseCase,
      getShippedRole as unknown as GetShippedRoleUseCase,
      createUserRole as unknown as CreateUserRoleUseCase,
    ),
    user,
  }
}

describe('SignUpOrchestrator', () => {
  it('opens the account and gives the person the customers’ role', async () => {
    const {
      admitSignUp,
// turystack:if sign_up_email_code || sign_up_phone_code
      consumeCode,
// turystack:end
      createUserRole,
      customer,
      getShippedRole,
      registerUser,
      signUp: orchestrator,
      user,
    } = signUp()

    await expect(orchestrator.execute(ana)).resolves.toBe(user)
    expect(admitSignUp.execute).toHaveBeenCalledWith({
      transaction_id: 'transaction-1',
    })
// turystack:if sign_up_email_code
    expect(consumeCode.execute).toHaveBeenCalledWith({
      code: '482913',
      purpose: 'sign_up',
      target: ana.email,
    }, SYSTEM)
// turystack:end
// turystack:if sign_up_phone_code
    expect(consumeCode.execute).toHaveBeenCalledWith({
      code: '482913',
      purpose: 'sign_up',
      target: ana.phone,
    }, SYSTEM)
// turystack:end
    expect(registerUser.execute).toHaveBeenCalledWith({
      ...mockUserContacts('ana@acme.test'),
// turystack:if sign_up_email_code
      email_verified: true,
// turystack:end
      locale: 'en',
      name: 'Ana Ribeiro',
// turystack:if sign_in_password
      password: 'Sup3rSecret!23',
// turystack:end
      time_zone: 'America/Sao_Paulo',
    }, SYSTEM)
    expect(getShippedRole.execute).toHaveBeenCalledWith({
      key: CUSTOMER_ROLE_KEY,
    }, SYSTEM)
    expect(createUserRole.execute).toHaveBeenCalledWith({
      role: customer,
      user_id: user.user_id,
    }, SYSTEM)
  })

  it('opens no account through the team’s application', async () => {
    const {
      admitSignUp,
      registerUser,
      signUp: orchestrator,
    } = signUp()

    admitSignUp.execute.mockRejectedValue(new iamExceptions.signUpClosed())

    await expect(orchestrator.execute(ana)).rejects.toThrow(
      iamExceptions.signUpClosed,
    )
    expect(registerUser.execute).not.toHaveBeenCalled()
  })

// turystack:if sign_up_email_code || sign_up_phone_code
  it('opens no account when a code is refused', async () => {
    const { consumeCode, registerUser, signUp: orchestrator } = signUp()

    consumeCode.execute.mockRejectedValue(new iamExceptions.invalidCode())

    await expect(orchestrator.execute(ana)).rejects.toThrow(
      iamExceptions.invalidCode,
    )
    expect(registerUser.execute).not.toHaveBeenCalled()
  })

// turystack:end
  it('gives no role when the contact is taken', async () => {
    const {
      createUserRole,
      registerUser,
      signUp: orchestrator,
    } = signUp()

    registerUser.execute.mockRejectedValue(new iamExceptions.alreadyRegistered())

    await expect(orchestrator.execute(ana)).rejects.toThrow(
      iamExceptions.alreadyRegistered,
    )
    expect(createUserRole.execute).not.toHaveBeenCalled()
  })
})

describe('SignUpOrchestrator, on the database', () => {
  // The registry the API reads, with the two clients a project is born with.

  const ana = {
    ...mockSignUpContacts('ana@acme.test'),
    locale: 'en',
    name: 'Ana Ribeiro',
// turystack:if sign_in_password
    password: 'Sup3rSecret!23',
// turystack:end
    transaction_id: 'customer-transaction',
  } as const

  const oauthService = {
    readTransaction: async (transactionId: string) => ({
      client_id: transactionId === 'backoffice-transaction' ? 'backoffice' : 'customer',
    }),
  }

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      VerifySignUpClientUseCase,
      CreateUserRoleUseCase,
      GetUserProfileUseCase,
      GetShippedRoleUseCase,
      CreateUserUseCase,
      FindAccessProfileUseCase,
      SeedIam,
      SignUpOrchestrator,
// turystack:if sign_up_email_code || sign_up_phone_code
      {
        provide: ConsumeOtpUseCase,
        useValue: {
          execute: vi.fn(),
        },
      },
// turystack:end
      {
        provide: OAuthService,
        useValue: oauthService,
      },
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let signUp: SignUpOrchestrator

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    signUp = database.get(SignUpOrchestrator)
  })

  databaseTest('makes the person a customer, with their profile and access read back', async () => {
    const user = await signUp.execute(ana)
    const held = await database.repository('iam_user_role').findMany({
      ...SYSTEM,
      where: (fields, { eq }) => eq(fields.user_id, user.user_id),
    })
    const profile = await database.get(GetUserProfileUseCase).execute({
      audience: 'customer',
      user_id: user.user_id,
    }, SYSTEM)
    const access = await database
      .get(FindAccessProfileUseCase)
      .resolveProfile(user.user_id)

    expect(held.map((userRole) => userRole.audience)).toEqual([
      'customer',
    ])
    expect(profile).toMatchObject({
      role: {
        key: 'customer',
      },
      user: {
        ...mockUserContacts('ana@acme.test'),
// turystack:if sign_in_password
        has_password: true,
// turystack:end
      },
    })
    expect(access?.organization_id).toBeNull()
    expect(access?.permission_ids).toContain('customer:profile.read')
  })

  databaseTest('opens no account through the backoffice', async () => {
    await expect(
      signUp.execute({
        ...ana,
        transaction_id: 'backoffice-transaction',
      }),
    ).rejects.toThrow(iamExceptions.signUpClosed)
    expect(await database.repository('iam_user').findMany(SYSTEM)).toEqual([])
  })

  databaseTest('refuses a contact that already has an account', async () => {
    await signUp.execute(ana)

    await expect(
      signUp.execute({
        ...ana,
// turystack:if email_required
        email: 'ANA@acme.test',
// turystack:end
      }),
    ).rejects.toThrow(iamExceptions.alreadyRegistered)
  })
})
