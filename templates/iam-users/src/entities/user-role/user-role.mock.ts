import type { z } from 'zod'

import { UserRole } from '@/entities/user-role/user-role.entity.js'
import type { userRoleSchema } from '@/entities/user-role/user-role.schema.js'

export function mockUserRole(
  overrides: Partial<z.infer<typeof userRoleSchema>> = {},
): UserRole {
  return new UserRole({
    audience: 'platform',
    created_at: new Date('2026-09-01T14:25:40.000Z'),
    role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
    updated_at: new Date('2026-09-01T14:25:40.000Z'),
    user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
    user_role_id: 'uro_00UTbSdqC02wF1qAH06PRpRo',
    ...overrides,
  })
}
