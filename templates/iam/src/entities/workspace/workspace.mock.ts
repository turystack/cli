// turystack:file-if workspaces
import type { z } from 'zod'

import { Workspace } from '@/entities/workspace/workspace.entity.js'
import type { workspaceSchema } from '@/entities/workspace/workspace.schema.js'

export function mockWorkspace(
  overrides: Partial<z.infer<typeof workspaceSchema>> = {},
): Workspace {
  return new Workspace({
    is_default: false,
    name: 'Operações',
    organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
    slug: 'operacoes',
    workspace_id: 'wks_00UTbSSHa02u9JdR1lZSjsKO',
    updated_at: new Date('2026-09-07T09:41:33.000Z'),
    ...overrides,
  })
}
