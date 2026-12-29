// turystack:file-if workspaces
import { describe, expect, it, vi } from 'vitest'

import type {
// turystack:if !sign_in_password
  CompleteSignInOrchestrator,
  FindUserUseCase,
// turystack:end
  CreateMembershipUseCase,
  CreateOrganizationUseCase,
  CreateWorkspaceUseCase,
  GetShippedRoleUseCase,
  CreateUserUseCase,
} from '__SCOPE__/iam'

import { IamTestTenantFactory } from '@/testing/iam-test-tenant.factory.js'

const ORGANIZATION_ID = 'org_00UTbS6uO030GzsnP45TGzmy'
const OWNER_ID = 'usr_00UTbTGAj02vptbQdLyYx7M8'
const OWNER_PHONE = '+15550001234'
const FOUNDER_ROLE_ID = 'rol_00UTbRnXx02ycDK28bqmNXUm'

describe('IamTestTenantFactory', () => {
  it('founds the tenant as a customer’s organization is — owner, organization under the reserved slug, default workspace, founder', async () => {
    const registerUser = {
      execute: vi.fn().mockResolvedValue({
        email: 'e2e+dev-run-tenant@e2e.invalid',
        phone: OWNER_PHONE,
        user_id: OWNER_ID,
      }),
    }
    const createOrganization = {
      execute: vi.fn().mockResolvedValue({
        name: 'e2e-run-tenant',
        organization_id: ORGANIZATION_ID,
      }),
    }
    const getShippedRole = {
      execute: vi.fn().mockResolvedValue({
        role_id: FOUNDER_ROLE_ID,
      }),
    }
    const createWorkspace = {
      execute: vi.fn().mockResolvedValue({}),
    }
    const createMembership = {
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
    const factory = new IamTestTenantFactory(
      registerUser as unknown as CreateUserUseCase,
      createOrganization as unknown as CreateOrganizationUseCase,
      getShippedRole as unknown as GetShippedRoleUseCase,
      createWorkspace as unknown as CreateWorkspaceUseCase,
      createMembership as unknown as CreateMembershipUseCase,
// turystack:if !sign_in_password
      findUser as unknown as FindUserUseCase,
      completeSignIn as unknown as CompleteSignInOrchestrator,
// turystack:end
    )

    const tenant = await factory.create({
      email: 'e2e+dev-run-tenant@e2e.invalid',
      name: 'e2e-run-tenant',
      phone: OWNER_PHONE,
      slug: 'e2e-run-tenant',
    })

    expect(registerUser.execute).toHaveBeenCalledWith(
      expect.objectContaining({
// turystack:if email && account_form
        email: 'e2e+dev-run-tenant@e2e.invalid',
// turystack:end
// turystack:if !account_form
        social_identity: expect.objectContaining({
          email: 'e2e+dev-run-tenant@e2e.invalid',
        }),
// turystack:end
// turystack:if phone_required
        phone: OWNER_PHONE,
// turystack:end
// turystack:if sign_in_password
        password: tenant.owner_password,
// turystack:end
      }), {
        reader: {
          kind: 'system',
        },
      })
    expect(createOrganization.execute).toHaveBeenCalledWith({
      name: 'e2e-run-tenant',
      slug: 'e2e-run-tenant',
    }, {
        reader: {
          kind: 'system',
        },
      })
    expect(getShippedRole.execute).toHaveBeenCalledWith({
      key: 'owner',
    }, {
        reader: {
          kind: 'system',
        },
      })
    expect(createWorkspace.execute).toHaveBeenCalledWith({
      is_default: true,
      name: 'e2e-run-tenant',
      organization_id: ORGANIZATION_ID,
    }, {
        reader: {
          kind: 'system',
        },
      })
    expect(createMembership.execute).toHaveBeenCalledWith({
      organization_id: ORGANIZATION_ID,
      role_id: FOUNDER_ROLE_ID,
      user_id: OWNER_ID,
    }, {
        reader: {
          kind: 'system',
        },
      })
    expect(tenant).toEqual({
      email: 'e2e+dev-run-tenant@e2e.invalid',
      organization_id: ORGANIZATION_ID,
// turystack:if sign_in_password
      owner_password: expect.any(String),
// turystack:end
// turystack:if phone_required
      phone: OWNER_PHONE,
// turystack:end
      user_id: OWNER_ID,
    })
  })
})
