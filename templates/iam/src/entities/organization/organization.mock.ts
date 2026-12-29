// turystack:file-if company
import type { z } from 'zod'

import { Organization } from '@/entities/organization/organization.entity.js'
import type { organizationSchema } from '@/entities/organization/organization.schema.js'

export function mockOrganization(
  overrides: Partial<z.infer<typeof organizationSchema>> = {},
): Organization {
  return new Organization({
    created_at: new Date('2026-08-12T10:00:00.000Z'),
    kind: 'customer',
    name: 'Acme Viagens',
    organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
    slug: 'acme-viagens',
    status: 'active',
// turystack:if workspaces
    workspace_mode: 'single',
// turystack:end
    updated_at: new Date('2026-08-12T10:00:00.000Z'),
    ...overrides,
  })
}
