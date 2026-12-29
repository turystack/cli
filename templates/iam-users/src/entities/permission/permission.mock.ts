import type { z } from 'zod'

import { Permission } from '@/entities/permission/permission.entity.js'
import type { permissionSchema } from '@/entities/permission/permission.schema.js'

export function mockPermission(
  overrides: Partial<z.infer<typeof permissionSchema>> = {},
): Permission {
  return new Permission({
    audience: 'backoffice',
    description: 'Invite a member to the team.',
    key: 'backoffice:member.invite',
    permission_id: 'prm_00UTbRf9702sxuabjI9LW0v2',
    ...overrides,
  })
}
