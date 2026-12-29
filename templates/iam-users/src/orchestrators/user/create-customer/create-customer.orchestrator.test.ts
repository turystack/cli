// turystack:file-if customer_by_team
import { ConfigService } from '@turystack/nestjs-config'
import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { NotificationService } from '@turystack/nestjs-notifications'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { describe, expect, it, vi } from 'vitest'

import { iamTables } from '@/database.tables.js'
import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { SeedIam } from '@/support/iam.seed.js'

import { CUSTOMER_ROLE_KEY, mockRole } from '@/entities/role/index.js'
import { mockUser, mockUserContacts } from '@/entities/user/index.js'
import { mockUserRole } from '@/entities/user-role/index.js'
import { CreateCustomerOrchestrator } from '@/orchestrators/user/create-customer/index.js'
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
import { CreateUserRoleUseCase } from '@/use-cases/user-role/create-user-role/index.js'
import { CreateCustomerUserUseCase } from '@/use-cases/user/create-customer-user/index.js'
import { GetUserUseCase } from '@/use-cases/user/get-user/index.js'

const SYSTEM = {
  reader: systemReader(),
}

const bia = {
  ...mockUserContacts('bia@acme.test'),
  name: 'Bia Souza',
}

const actor: Actor = {
  permissions: [
    'backoffice:user.create',
  ],
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

function createCustomerOf() {
  const user = mockUser({
    name: 'Bia Souza',
  })
  const role = mockRole({
    audience: 'customer',
    key: CUSTOMER_ROLE_KEY,
  })
  const getUser = {
    execute: vi.fn().mockResolvedValue(
      mockUser({
        locale: 'pt-br',
      }),
    ),
  }
  const createCustomerUser = {
    execute: vi.fn().mockResolvedValue(user),
  }
  const getShippedRole = {
    execute: vi.fn().mockResolvedValue(role),
  }
  const createUserRole = {
    execute: vi.fn().mockResolvedValue(mockUserRole()),
  }

  return {
    createCustomer: new CreateCustomerOrchestrator(
      getUser as unknown as GetUserUseCase,
      createCustomerUser as unknown as CreateCustomerUserUseCase,
      getShippedRole as unknown as GetShippedRoleUseCase,
      createUserRole as unknown as CreateUserRoleUseCase,
    ),
    createCustomerUser,
    createUserRole,
    getShippedRole,
    role,
    user,
  }
}

describe('CreateCustomerOrchestrator', () => {
  it('opens the account in the operator’s language, with the customers’ role', async () => {
    const {
      createCustomer,
      createCustomerUser,
      createUserRole,
      getShippedRole,
      role,
      user,
    } = createCustomerOf()

    await expect(
      createCustomer.execute({
        ...bia,
        actor,
      }, SYSTEM),
    ).resolves.toBe(user)
    expect(createCustomerUser.execute).toHaveBeenCalledWith({
      ...bia,
      locale: 'pt-br',
    }, SYSTEM)
    expect(getShippedRole.execute).toHaveBeenCalledWith({
      key: CUSTOMER_ROLE_KEY,
    }, SYSTEM)
    expect(createUserRole.execute).toHaveBeenCalledWith({
      role,
      user_id: user.user_id,
    }, SYSTEM)
  })
})

describe('CreateCustomerOrchestrator, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      CreateCustomerOrchestrator,
      CreateCustomerUserUseCase,
      CreateUserRoleUseCase,
      GetShippedRoleUseCase,
      GetUserUseCase,
      SeedIam,
      {
        provide: ConfigService,
        useValue: {
          get: () => 'http://app.acme.test',
        },
      },
      {
        provide: NotificationService,
        useValue: {
          send: vi.fn(),
        },
      },
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let operator: Actor

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase

    const userCreated = await database.repository('iam_user').insert({
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana Ribeiro',
    }, SYSTEM)

    operator = {
      permissions: [
        'backoffice:user.create',
      ],
      user_id: userCreated.user_id,
    }
  })

  databaseTest('writes an account nobody proved, held by a customer', async () => {
    const customer = await database.get(CreateCustomerOrchestrator).execute({
      ...bia,
      actor: operator,
    }, SYSTEM)
    const held = await database.repository('iam_user_role').findMany({
      ...SYSTEM,
      where: (fields, { eq }) => eq(fields.user_id, customer.user_id),
    })

    expect(await database.repository('iam_user').findById(customer.user_id, SYSTEM)).toMatchObject({
      ...bia,
// turystack:if email
      email_verified_at: null,
// turystack:end
      last_signed_in_at: null,
// turystack:if sign_in_password
      password_hash: null,
// turystack:end
// turystack:if phone
      phone_verified_at: null,
// turystack:end
    })
    expect(held.map((userRole) => userRole.audience)).toEqual([
      'customer',
    ])
  })

  databaseTest('opens one account for a contact', async () => {
    const createCustomer = database.get(CreateCustomerOrchestrator)

    await createCustomer.execute({
      ...bia,
      actor: operator,
    }, SYSTEM)

    await expect(
      createCustomer.execute({
        ...bia,
        actor: operator,
      }, SYSTEM),
// turystack:if email_required
    ).rejects.toThrow(iamExceptions.emailTaken)
// turystack:else
    ).rejects.toThrow(iamExceptions.phoneTaken)
// turystack:end
  })
})
