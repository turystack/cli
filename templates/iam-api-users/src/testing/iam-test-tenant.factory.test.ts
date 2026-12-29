import { describe, expect, it, vi } from 'vitest'

import type {
// turystack:if !sign_in_password
  CompleteSignInOrchestrator,
  FindUserUseCase,
// turystack:end
  CreateUserRoleUseCase,
  CreateUserUseCase,
  GetShippedRoleUseCase,
} from '__SCOPE__/iam'

import { IamTestTenantFactory } from '@/testing/iam-test-tenant.factory.js'

const PERSON_ID = 'usr_00UTbTGAj02vptbQdLyYx7M8'
const CUSTOMER_ROLE = {
  audience: 'customer',
  role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
}
const NARROWED_ROLE_ID = 'rol_00UTbRnXx02ycDK28bqmNXVI'
const SYSTEM = {
  reader: {
    kind: 'system',
  },
}

function factoryOf() {
  const createUser = {
    execute: vi.fn().mockResolvedValue({
      email: 'e2e+dev-run-tenant@e2e.invalid',
      phone: '+15550001234',
      user_id: PERSON_ID,
    }),
  }
  const getShippedRole = {
    execute: vi.fn().mockResolvedValue(CUSTOMER_ROLE),
  }
  const createUserRole = {
    execute: vi.fn().mockResolvedValue({}),
  }
// turystack:if !sign_in_password
  const findUser = {
    execute: vi.fn().mockResolvedValue(undefined),
  }
  const completeSignIn = {
    execute: vi.fn().mockResolvedValue({
      type: 'redirect',
      url: 'https://app.test/callback?code=1',
    }),
  }
// turystack:end

  return {
// turystack:if !sign_in_password
    completeSignIn,
// turystack:end
    createUser,
    createUserRole,
    factory: new IamTestTenantFactory(
      createUser as unknown as CreateUserUseCase,
      getShippedRole as unknown as GetShippedRoleUseCase,
      createUserRole as unknown as CreateUserRoleUseCase,
// turystack:if !sign_in_password
      findUser as unknown as FindUserUseCase,
      completeSignIn as unknown as CompleteSignInOrchestrator,
// turystack:end
    ),
// turystack:if !sign_in_password
    findUser,
// turystack:end
    getShippedRole,
  }
}

const REQUEST = {
  email: 'e2e+dev-run-tenant@e2e.invalid',
  name: 'e2e-run-tenant',
  phone: '+15550001234',
  slug: 'e2e-run-tenant',
}

describe('IamTestTenantFactory', () => {
  it('creates the customer as an account is opened', async () => {
    const { createUser, createUserRole, factory, getShippedRole } = factoryOf()
    const tenant = await factory.create(REQUEST)

    expect(createUser.execute).toHaveBeenCalledWith(
      expect.objectContaining({
// turystack:if email && account_form
        email: REQUEST.email,
// turystack:end
// turystack:if phone_required
        phone: REQUEST.phone,
// turystack:end
// turystack:if sign_in_password
        password: tenant.owner_password,
// turystack:end
      }),
      SYSTEM,
    )
    expect(getShippedRole.execute).toHaveBeenCalledWith(
      {
        key: 'customer',
      },
      SYSTEM,
    )
    expect(createUserRole.execute).toHaveBeenCalledWith(
      {
        role: CUSTOMER_ROLE,
        user_id: PERSON_ID,
      },
      SYSTEM,
    )
    expect(tenant).toEqual({
      email: REQUEST.email,
// turystack:if sign_in_password
      owner_password: expect.any(String),
// turystack:end
// turystack:if phone_required
      phone: REQUEST.phone,
// turystack:end
      user_id: PERSON_ID,
    })
  })

  it('gives the customer the role the run hands instead', async () => {
    const { createUserRole, factory, getShippedRole } = factoryOf()

    await factory.create({
      ...REQUEST,
      attributes: {
        role_id: NARROWED_ROLE_ID,
      },
    })

    expect(getShippedRole.execute).not.toHaveBeenCalled()
    expect(createUserRole.execute).toHaveBeenCalledWith(
      {
        role: {
          audience: 'customer',
          role_id: NARROWED_ROLE_ID,
        },
        user_id: PERSON_ID,
      },
      SYSTEM,
    )
  })

// turystack:if !sign_in_password
  it('signs the person of an address in again, and creates nothing', async () => {
    const { completeSignIn, createUser, factory, findUser } = factoryOf()

    findUser.execute.mockResolvedValue({
      user_id: PERSON_ID,
    })

    await expect(
      factory.create({
        ...REQUEST,
        transaction_id: 'transaction',
      }),
    ).resolves.toMatchObject({
      redirect_to: 'https://app.test/callback?code=1',
      user_id: PERSON_ID,
    })
    expect(createUser.execute).not.toHaveBeenCalled()
    expect(completeSignIn.execute).toHaveBeenCalledWith({
      method: '__SESSION_METHOD__',
      transaction_id: 'transaction',
      user_id: PERSON_ID,
    })
  })

  it('hands the tokens over where the app signs in on its own screens', async () => {
    const { completeSignIn, factory } = factoryOf()
    const session = {
      access_token: 'access',
      expires_at: 1,
      refresh_token: 'refresh',
      type: 'session',
    }

    completeSignIn.execute.mockResolvedValue(session)

    const tenant = await factory.create({
      ...REQUEST,
      transaction_id: 'transaction',
    })

    expect(tenant.next_action).toEqual(session)
    expect(tenant.redirect_to).toBeUndefined()
  })
// turystack:end
})
