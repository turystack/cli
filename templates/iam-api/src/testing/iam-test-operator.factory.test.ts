import { describe, expect, it, vi } from 'vitest'

import type {
  CreatePlatformRoleUseCase,
  CompleteSignInOrchestrator,
  CreateMembershipUseCase,
  FindMembershipUseCase,
  ListPermissionsByKeysUseCase,
  FindUserUseCase,
  GetOrganizationUseCase,
  GetRoleKeysUseCase,
  GetShippedRoleUseCase,
  CreateUserUseCase,
} from '__SCOPE__/iam'
import {
  PERMISSION,
  PERMISSION_KEYS,
  PLATFORM_PERMISSION_KEYS,
} from '__SCOPE__/iam'

import { IamTestOperatorFactory } from '@/testing/iam-test-operator.factory.js'

const PLATFORM_ID = 'org_00UTbS6uO030GzsnP45TGzmy'
const OPERATOR_ROLE_ID = 'rol_00UTbRnXx02ycDK28bqmNXUm'
const NARROWED_ROLE_ID = 'rol_00UTbRnXx02ycDK28bqmNXVI'
const USER_READ_GRANT = {
  permission_id: 'prm_00UTbRf9702sxuabjI9LW0vJ',
}
const PERSON = {
  email: 'e2e+dev-run-operator@e2e.invalid',
  phone: '+15550001234',
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

function factoryOf(
  options: {
    found?: boolean
    // The role the person already holds in the platform, when a member.
    member?: string
    roleKeys?: string[]
  } = {},
) {
  const getOrganization = {
    execute: vi.fn().mockResolvedValue({
      organization_id: PLATFORM_ID,
    }),
  }
  const findUser = {
    execute: vi.fn().mockResolvedValue(options.found ? PERSON : undefined),
  }
  const registerUser = {
    execute: vi.fn().mockResolvedValue(PERSON),
  }
  const findMembership = {
    execute: vi.fn().mockResolvedValue(
      options.member
        ? {
            membership_id: 'membership',
            role_id: options.member,
          }
        : undefined,
    ),
  }
  const getShippedRole = {
    execute: vi.fn().mockResolvedValue({
      role_id: OPERATOR_ROLE_ID,
    }),
  }
  const listPermissionsByKeys = {
    execute: vi.fn(async (input: { keys: readonly string[] }) =>
      input.keys.map(() => USER_READ_GRANT),
    ),
  }
  const addPlatformRole = {
    execute: vi.fn(async (input: { permissions: readonly string[] }) => ({
      permissions: [
        ...input.permissions,
      ].sort(),
      role_id: NARROWED_ROLE_ID,
    })),
  }
  const getRoleKeys = {
    execute: vi.fn().mockResolvedValue(options.roleKeys ?? []),
  }
  const createMembership = {
    execute: vi.fn().mockResolvedValue({}),
  }
  const completeSignIn = {
    execute: vi.fn().mockResolvedValue({
      type: 'redirect',
      url: 'https://backoffice.test/callback?code=1',
    }),
  }

  return {
    addPlatformRole,
    completeSignIn,
    createMembership,
    listPermissionsByKeys,
    factory: new IamTestOperatorFactory(
      getOrganization as unknown as GetOrganizationUseCase,
      findUser as unknown as FindUserUseCase,
      registerUser as unknown as CreateUserUseCase,
      findMembership as unknown as FindMembershipUseCase,
      getShippedRole as unknown as GetShippedRoleUseCase,
      listPermissionsByKeys as unknown as ListPermissionsByKeysUseCase,
      addPlatformRole as unknown as CreatePlatformRoleUseCase,
      getRoleKeys as unknown as GetRoleKeysUseCase,
      createMembership as unknown as CreateMembershipUseCase,
      completeSignIn as unknown as CompleteSignInOrchestrator,
    ),
    getOrganization,
    getRoleKeys,
    getShippedRole,
    registerUser,
  }
}

describe('IamTestOperatorFactory', () => {
  it('registers the person at the address, joins them to the platform as an operator, and completes the sign-in', async () => {
    const test = factoryOf()

    const operator = await test.factory.create({
      email: PERSON.email,
      name: 'e2e-run-operator',
      phone: PERSON.phone,
      transaction_id: 'transaction',
    })

    expect(test.getOrganization.execute).toHaveBeenCalledWith({
      slug: 'platform',
    }, {
        reader: {
          kind: 'system',
        },
      })
    expect(test.registerUser.execute).toHaveBeenCalledWith(
      expect.objectContaining({
// turystack:if email && account_form
        email: PERSON.email,
// turystack:end
// turystack:if !account_form
        social_identity: expect.objectContaining({
          email: PERSON.email,
          name: 'Platform Operator',
        }),
// turystack:end
// turystack:if phone_required
        phone: PERSON.phone,
// turystack:end
// turystack:if account_form
        name: 'Platform Operator',
// turystack:end
// turystack:if sign_in_password
        password: operator.operator_password,
// turystack:end
      }), {
        reader: {
          kind: 'system',
        },
      })
    expect(test.getShippedRole.execute).toHaveBeenCalledWith({
      key: 'operator',
    }, {
        reader: {
          kind: 'system',
        },
      })
    expect(test.addPlatformRole.execute).not.toHaveBeenCalled()
    expect(test.listPermissionsByKeys.execute).not.toHaveBeenCalled()
    expect(test.createMembership.execute).toHaveBeenCalledWith({
      organization_id: PLATFORM_ID,
      role_id: OPERATOR_ROLE_ID,
      user_id: PERSON.user_id,
    }, {
        reader: {
          kind: 'system',
        },
      })
    expect(test.completeSignIn.execute).toHaveBeenCalledWith({
      method: '__SESSION_METHOD__',
      transaction_id: 'transaction',
      user_id: PERSON.user_id,
    })
    expect(operator).toEqual({
      email: PERSON.email,
// turystack:if sign_in_password
      operator_password: expect.any(String),
// turystack:end
      organization_id: PLATFORM_ID,
// turystack:if phone_required
      phone: PERSON.phone,
// turystack:end
      redirect_to: 'https://backoffice.test/callback?code=1',
      user_id: PERSON.user_id,
    })
  })

  it('narrowed, joins them with a platform role of their own granting only the keys, authored by them', async () => {
    const test = factoryOf()

    const operator = await test.factory.create({
      email: PERSON.email,
      keys: [
        PERMISSION.backoffice.user.read,
      ],
      name: 'e2e-run-reader',
      phone: PERSON.phone,
    })

    expect(test.listPermissionsByKeys.execute).toHaveBeenCalledWith({
      keys: [
        PERMISSION.backoffice.user.read,
      ],
    }, {
        reader: {
          kind: 'system',
        },
      })
    expect(test.addPlatformRole.execute).toHaveBeenCalledWith({
      created_by: PERSON.user_id,
      grants: [
        USER_READ_GRANT,
      ],
      name: 'e2e-run-reader',
      organization_id: PLATFORM_ID,
      permissions: [
        PERMISSION.backoffice.user.read,
      ],
    }, {
        reader: {
          kind: 'system',
        },
      })
    expect(test.createMembership.execute).toHaveBeenCalledWith({
      organization_id: PLATFORM_ID,
      role_id: NARROWED_ROLE_ID,
      user_id: PERSON.user_id,
    }, {
        reader: {
          kind: 'system',
        },
      })
    expect(test.getRoleKeys.execute).not.toHaveBeenCalled()
    expect(operator).toMatchObject({
      keys: [
        PERMISSION.backoffice.user.read,
      ],
      user_id: PERSON.user_id,
    })
  })

  it('narrowed to nothing, holds a role that grants no key', async () => {
    const test = factoryOf()

    const operator = await test.factory.create({
      email: PERSON.email,
      keys: [],
      name: 'e2e-run-nothing',
      phone: PERSON.phone,
    })

    expect(test.addPlatformRole.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        permissions: [],
      }), {
        reader: {
          kind: 'system',
        },
      })
    expect(operator.keys).toEqual([])
  })

  it('hands the same person again, with no new membership, for a second session', async () => {
    const test = factoryOf({
      found: true,
      member: OPERATOR_ROLE_ID,
    })

    const operator = await test.factory.create({
      email: PERSON.email,
      name: 'e2e-run-operator',
      phone: PERSON.phone,
      transaction_id: 'again',
    })

    expect(test.registerUser.execute).not.toHaveBeenCalled()
    expect(test.createMembership.execute).not.toHaveBeenCalled()
    expect(test.getRoleKeys.execute).not.toHaveBeenCalled()
// turystack:if sign_in_password
    expect(operator.operator_password).toBeUndefined()
// turystack:end
    expect(operator.keys).toBeUndefined()
    expect(operator.redirect_to).toBe('https://backoffice.test/callback?code=1')
  })

  it('answers the keys a narrowed person already holds, and never changes their role', async () => {
    const test = factoryOf({
      found: true,
      member: NARROWED_ROLE_ID,
      roleKeys: [
        PERMISSION.backoffice.organization.read,
      ],
    })

    // Asked with other keys: the test audience compares and refuses (409).
    const operator = await test.factory.create({
      email: PERSON.email,
      keys: [
        PERMISSION.backoffice.user.read,
      ],
      name: 'e2e-run-reader',
      phone: PERSON.phone,
    })

    expect(test.getRoleKeys.execute).toHaveBeenCalledWith({
      role_id: NARROWED_ROLE_ID,
    }, {
        reader: {
          kind: 'system',
        },
      })
    expect(test.addPlatformRole.execute).not.toHaveBeenCalled()
    expect(test.createMembership.execute).not.toHaveBeenCalled()
    expect(operator.keys).toEqual([
      PERMISSION.backoffice.organization.read,
    ])
  })

  it('completes no authorization when none is in progress', async () => {
    const test = factoryOf({
      found: true,
    })

    const operator = await test.factory.create({
      email: PERSON.email,
      name: 'e2e-run-operator',
      phone: PERSON.phone,
    })

    expect(test.createMembership.execute).toHaveBeenCalledOnce()
    expect(test.completeSignIn.execute).not.toHaveBeenCalled()
    expect(operator.redirect_to).toBeUndefined()
  })

  it('checks keys against the whole catalogue, and the platform audience for a platform role', () => {
    expect(factoryOf().factory.catalogue).toEqual({
      keys: PERMISSION_KEYS,
      platformKeys: PLATFORM_PERMISSION_KEYS,
    })
    expect(PLATFORM_PERMISSION_KEYS).toContain(PERMISSION.backoffice.user.read)
    expect(PLATFORM_PERMISSION_KEYS).not.toContain(
      PERMISSION.console.profile.read,
    )
  })
})
