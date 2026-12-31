import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'

import { AccessForbiddenException } from '@turystack/nestjs-access'
import { systemReader } from '@turystack/nestjs-context'

import { CUSTOMER_ROLE_KEY, mockRole, type RoleAudience } from '@/entities/role/index.js'
import { mockUserRole, type UserRole } from '@/entities/user-role/index.js'
import { CompleteSignInOrchestrator } from '@/orchestrators/session/complete-sign-in/index.js'
import type { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
import type { CompleteAuthorizationUseCase } from '@/use-cases/session/complete-authorization/index.js'
import type { GetSignInClientUseCase } from '@/use-cases/session/get-sign-in-client/index.js'
import type { CreateUserRoleUseCase } from '@/use-cases/user-role/create-user-role/index.js'
import type { FindUserRoleUseCase } from '@/use-cases/user-role/find-user-role/index.js'

const SYSTEM = {
  reader: systemReader(),
}

// Loaded through the use-cases this composes, which the spec stands in for.
vi.mock('__SCOPE__/oauth-clients', () => ({
  getClient: () => undefined,
}))

const ANA: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'
const CALLBACK = {
  type: 'redirect',
  url: 'https://app.acme.test/callback?code=1',
}

const input: Parameters<CompleteSignInOrchestrator['execute']>[0] = {
  method: '__SESSION_METHOD__',
// turystack:if sign_in_password
  password_changed_at: new Date('2026-09-02T10:00:00.000Z'),
// turystack:end
  transaction_id: 'transaction-1',
  user_id: ANA,
}

function completeSignIn(roleAudience: RoleAudience | null, held?: UserRole) {
  const customer = mockRole({
    audience: 'customer',
    key: CUSTOMER_ROLE_KEY,
  })
  const getSignInClient = {
    execute: vi.fn().mockResolvedValue({
      role_audience: roleAudience,
    }),
  }
  const findUserRole = {
    execute: vi.fn().mockResolvedValue(held),
  }
  const getShippedRole = {
    execute: vi.fn().mockResolvedValue(customer),
  }
  const createUserRole = {
    execute: vi.fn().mockResolvedValue(mockUserRole()),
  }
  const completeAuthorization = {
    execute: vi.fn().mockResolvedValue(CALLBACK),
  }

  return {
    completeAuthorization,
    completeSignIn: new CompleteSignInOrchestrator(
      getSignInClient as unknown as GetSignInClientUseCase,
      findUserRole as unknown as FindUserRoleUseCase,
      getShippedRole as unknown as GetShippedRoleUseCase,
      createUserRole as unknown as CreateUserRoleUseCase,
      completeAuthorization as unknown as CompleteAuthorizationUseCase,
    ),
    createUserRole,
    customer,
    findUserRole,
  }
}

describe('CompleteSignInOrchestrator', () => {
  it('completes for a person who holds a role on the application they enter', async () => {
    const {
      completeAuthorization,
      completeSignIn: complete,
      createUserRole,
      findUserRole,
    } = completeSignIn('platform', mockUserRole())

    await expect(complete.execute(input)).resolves.toEqual(CALLBACK)
    expect(findUserRole.execute).toHaveBeenCalledWith({
      audience: 'platform',
      user_id: ANA,
    }, SYSTEM)
    expect(createUserRole.execute).not.toHaveBeenCalled()
    expect(completeAuthorization.execute).toHaveBeenCalledWith({
      context: {
        method: '__SESSION_METHOD__',
// turystack:if sign_in_password
        password_changed_at: '2026-09-02T10:00:00.000Z',
// turystack:end
      },
      transaction_id: 'transaction-1',
      user_id: ANA,
    })
  })

  it('makes a customer of who enters the product for the first time', async () => {
    const {
      completeSignIn: complete,
      createUserRole,
      customer,
    } = completeSignIn('customer')

    await expect(complete.execute(input)).resolves.toEqual(CALLBACK)
    expect(createUserRole.execute).toHaveBeenCalledWith({
      role: customer,
      user_id: ANA,
    }, SYSTEM)
  })

  it('refuses the team’s application to who holds no role on it, and completes nothing', async () => {
    const {
      completeAuthorization,
      completeSignIn: complete,
      createUserRole,
    } = completeSignIn('platform')

    await expect(complete.execute(input)).rejects.toThrow(
      AccessForbiddenException,
    )
    expect(createUserRole.execute).not.toHaveBeenCalled()
    expect(completeAuthorization.execute).not.toHaveBeenCalled()
  })
})
