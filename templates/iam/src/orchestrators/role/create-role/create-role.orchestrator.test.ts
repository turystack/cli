import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'

// turystack:if content_inputs
import { everyLanguage } from '@/entities/role/index.js'
// turystack:end
import type { Actor } from '@/support/iam.authority.js'

import { mockPermission } from '@/entities/permission/index.js'
import { Role } from '@/entities/role/index.js'
import { CreateRoleOrchestrator } from '@/orchestrators/role/create-role/index.js'
import type { GetOrganizationUseCase } from '@/use-cases/organization/get-organization/index.js'
import type { ListPermissionsByKeysUseCase } from '@/use-cases/permission/list-permissions-by-keys/index.js'
import type { CreateRoleUseCase } from '@/use-cases/role/create-role/index.js'
// turystack:if localized_content
import type { GetRoleUseCase } from '@/use-cases/role/get-role/index.js'
// turystack:end

const SYSTEM = {
  reader: systemReader(),
}


// turystack:if content_inputs
const TEXTS = {
  description: null,
  name: everyLanguage('Equipe Financeira'),
}

// turystack:end
const actor: Actor = {
  permissions: [
    'console:member.read',
    'console:role.create',
    'console:role.update',
  ],
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

describe('CreateRoleOrchestrator', () => {
  it('finds the grants for the keys asked plus the profile pair, and adds the role with them', async () => {
    const grants = [
      mockPermission(),
    ]
    const listPermissionsByKeys = {
      execute: vi.fn().mockResolvedValue(grants),
    }
    const addRole = {
      execute: vi.fn().mockResolvedValue({
// turystack:if localized_content
        role_id: 'rol_00UTbRnXx02ycDK28bqmNXV2',
// turystack:else
        key: 'equipe-financeira',
// turystack:end
      }),
    }
    const input: Parameters<CreateRoleOrchestrator['execute']>[0] = {
      actor,
// turystack:if !content_inputs
      name: 'Equipe Financeira',
// turystack:end
      organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
      permissions: [
        'console:member.read',
      ] as const,
// turystack:if content_inputs
      texts: TEXTS,
// turystack:end
    }
// turystack:if localized_content
    const readRole = {
      execute: vi.fn().mockResolvedValue({
        name: 'Equipe Financeira',
      }),
    }
// turystack:end

    await expect(
      new CreateRoleOrchestrator(
        listPermissionsByKeys as unknown as ListPermissionsByKeysUseCase,
        addRole as unknown as CreateRoleUseCase,
        {} as GetOrganizationUseCase,
// turystack:if localized_content
        readRole as unknown as GetRoleUseCase,
// turystack:end
      ).execute(input, SYSTEM),
    ).resolves.toEqual({
// turystack:if localized_content
      name: 'Equipe Financeira',
// turystack:else
      key: 'equipe-financeira',
// turystack:end
    })
// turystack:if localized_content
    expect(readRole.execute).toHaveBeenCalledWith({
      actor,
      organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
      role_id: 'rol_00UTbRnXx02ycDK28bqmNXV2',
    }, SYSTEM)
// turystack:end
    expect(listPermissionsByKeys.execute).toHaveBeenCalledWith({
      keys: [
        'console:member.read',
        ...Role.ownAccountKeys('organization'),
      ],
    }, SYSTEM)
    expect(addRole.execute).toHaveBeenCalledWith({
      ...input,
// turystack:if content_inputs
      description: null,
// turystack:end
      grants,
// turystack:if content_inputs
      name: 'Equipe Financeira',
// turystack:end
    }, SYSTEM)
  })

  it('finds the owner of a platform-scoped role by its kind: the platform, the customer chosen, or none', async () => {
    const grants = [
      mockPermission(),
    ]
    const listPermissionsByKeys = {
      execute: vi.fn().mockResolvedValue(grants),
    }
    const createRole = {
      execute: vi.fn().mockResolvedValue({
        key: 'suporte',
      }),
    }
    const platform = {
      kind: 'platform',
      organization_id: 'org_00UTbS2qH02dwHTRTFRxWM8e',
    }
    const getOrganization = {
      execute: vi.fn().mockResolvedValue(platform),
    }
    const orchestrator = new CreateRoleOrchestrator(
      listPermissionsByKeys as unknown as ListPermissionsByKeysUseCase,
      createRole as unknown as CreateRoleUseCase,
      getOrganization as unknown as GetOrganizationUseCase,
// turystack:if localized_content
      {
        execute: vi.fn(),
      } as unknown as GetRoleUseCase,
// turystack:end
    )
    const fields = {
      actor,
// turystack:if !content_inputs
      name: 'Suporte',
// turystack:end
      permissions: [
        'backoffice:user.read',
      ] as const,
// turystack:if content_inputs
      texts: TEXTS,
// turystack:end
    }

    await orchestrator.execute({
      ...fields,
      kind: 'platform',
    }, SYSTEM)
    await orchestrator.execute({
      ...fields,
      kind: 'environment',
      organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
    }, SYSTEM)

    expect(getOrganization.execute.mock.calls).toEqual([
      [
        {
          slug: 'platform',
        },
        SYSTEM,
      ],
    ])
    expect(listPermissionsByKeys.execute).toHaveBeenCalledWith({
      keys: [
        'backoffice:user.read',
        ...Role.ownAccountKeys('platform'),
      ],
    }, SYSTEM)
    expect(createRole.execute.mock.calls.map(([input]) => input.organization)).toEqual([
      platform,
      null,
    ])
  })
})
