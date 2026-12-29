import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'

// turystack:if content_inputs
import { everyLanguage } from '@/entities/role/index.js'
// turystack:end
import type { Actor } from '@/support/iam.authority.js'

import { mockPermission } from '@/entities/permission/index.js'
import { Role } from '@/entities/role/index.js'
import { UpdateRoleOrchestrator } from '@/orchestrators/role/update-role/index.js'
import type { ListPermissionsByKeysUseCase } from '@/use-cases/permission/list-permissions-by-keys/index.js'
// turystack:if localized_content
import type { GetRoleUseCase } from '@/use-cases/role/get-role/index.js'
// turystack:end
import type { UpdateRoleUseCase } from '@/use-cases/role/update-role/index.js'

const SYSTEM = {
  reader: systemReader(),
}

// turystack:if content_inputs
const TEXTS = {
  description: null,
  name: everyLanguage('Financeiro'),
}

// turystack:end
const actor: Actor = {
  permissions: [
    'backoffice:member.read',
    'backoffice:role.create',
    'backoffice:role.update',
  ],
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

const input: Parameters<UpdateRoleOrchestrator['execute']>[0] = {
  actor,
  role_id: 'rol_00UTbRnXx02ycDK28bqmNXV2',
}

function updateRole() {
  const grants = [
    mockPermission(),
  ]
  const listPermissionsByKeys = {
    execute: vi.fn().mockResolvedValue(grants),
  }
  const editRole = {
    execute: vi.fn().mockResolvedValue({
      name: 'Financeiro',
    }),
  }

// turystack:if localized_content
  const readRole = {
    execute: vi.fn().mockResolvedValue({
      name: 'Financeiro',
    }),
  }

// turystack:end
  return {
    editRole,
    listPermissionsByKeys,
    grants,
    updateRole: new UpdateRoleOrchestrator(
      listPermissionsByKeys as unknown as ListPermissionsByKeysUseCase,
      editRole as unknown as UpdateRoleUseCase,
// turystack:if localized_content
      readRole as unknown as GetRoleUseCase,
// turystack:end
    ),
  }
}

describe('UpdateRoleOrchestrator', () => {
  it('finds the grants for new keys plus the profile pair, and edits the role with them', async () => {
    const update = updateRole()

    await expect(
      update.updateRole.execute({
        ...input,
        permissions: [
          'backoffice:member.read',
        ],
      }, SYSTEM),
    ).resolves.toEqual({
      name: 'Financeiro',
    })
    expect(update.listPermissionsByKeys.execute).toHaveBeenCalledWith({
      keys: [
        'backoffice:member.read',
        ...Role.ownAccountKeys('platform'),
      ],
    }, SYSTEM)
    expect(update.editRole.execute).toHaveBeenCalledWith({
      ...input,
      grants: update.grants,
      permissions: [
        'backoffice:member.read',
      ],
    }, SYSTEM)
  })

  it('reads no grants when the keys are left as they are', async () => {
    const update = updateRole()

    await update.updateRole.execute({
      ...input,
// turystack:if content_inputs
      texts: TEXTS,
// turystack:else
      name: 'Financeiro',
// turystack:end
    }, SYSTEM)

    expect(update.listPermissionsByKeys.execute).not.toHaveBeenCalled()
    expect(update.editRole.execute).toHaveBeenCalledWith({
      ...input,
// turystack:if content_inputs
      description: null,
// turystack:end
      grants: undefined,
      name: 'Financeiro',
// turystack:if content_inputs
      texts: TEXTS,
// turystack:end
    }, SYSTEM)
  })

})
