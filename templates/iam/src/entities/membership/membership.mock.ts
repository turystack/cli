// turystack:file-if company
import type { z } from 'zod'

import { Membership } from '@/entities/membership/membership.entity.js'
import type { membershipSchema } from '@/entities/membership/membership.schema.js'

export function mockMembership(
  overrides: Partial<z.infer<typeof membershipSchema>> = {},
): Membership {
  return new Membership({
    created_at: new Date('2026-09-01T14:25:40.000Z'),
    membership_id: 'mbr_00UTbSdqC02wF1qAH06PRpRo',
    organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
    role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
    status: 'active',
    user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
// turystack:if workspaces
    workspace_id: null,
// turystack:end
    updated_at: new Date('2026-09-01T14:25:40.000Z'),
    ...overrides,
  })
}
