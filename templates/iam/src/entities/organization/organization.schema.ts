// turystack:file-if company
import { z } from 'zod'

import { PrefixedIdSchema, RequiredStringSchema, SlugSchema } from '@turystack/fields'

import {
  ORGANIZATION_KINDS,
  ORGANIZATION_STATUSES,
// turystack:if workspaces
  WORKSPACE_MODES,
// turystack:end
} from '__SCOPE__/database'

export const organizationKindSchema = z.enum(ORGANIZATION_KINDS).meta({
  description: 'Organization kind',
  example: 'customer',
  id: 'OrganizationKind',
})

export const organizationStatusSchema = z.enum(ORGANIZATION_STATUSES).meta({
  description: 'Organization status',
  example: 'active',
  id: 'OrganizationStatus',
})

// turystack:if workspaces
export const organizationWorkspaceModeSchema = z.enum(WORKSPACE_MODES).meta({
  description: 'Workspace mode',
  example: 'multi',
  id: 'OrganizationWorkspaceMode',
})
// turystack:end

export const organizationSchema = z.object({
  organization_id: PrefixedIdSchema('org').meta({
    description: 'Organization id',
    example: 'org_00UTbS6uO030GzsnP45TGzmy',
  }),
  kind: organizationKindSchema,
  name: RequiredStringSchema({
    max: 120,
  }).meta({
    description: 'Display name',
    example: 'Acme Viagens',
  }),
  slug: SlugSchema({
    max: 60,
  }).meta({
    description: 'Unique slug',
    example: 'acme-viagens',
  }),
// turystack:if workspaces
  workspace_mode: organizationWorkspaceModeSchema,
// turystack:end
  status: organizationStatusSchema,
  created_at: z.date().meta({
    description: 'Insert instant',
    example: '2026-08-12T10:00:00.000Z',
  }),
  updated_at: z.date().meta({
    description: 'Last write instant; the row version event identifiers are built from',
    example: '2026-08-12T10:00:00.000Z',
  }),
})

export const organizationEventDataSchema = organizationSchema.pick({
  organization_id: true,
  kind: true,
  name: true,
  slug: true,
// turystack:if workspaces
  workspace_mode: true,
// turystack:end
  status: true,
  created_at: true,
})

export const organizationUpdatedEventDataSchema = organizationEventDataSchema.extend({
  changes: z
    .partialRecord(
      organizationEventDataSchema.keyof(),
      z.object({
        after: z.unknown(),
        before: z.unknown(),
      }),
    )
    .meta({
      description: 'Changed fields, before and after',
    }),
})
// turystack:if notice_email

export const organizationSuspendedNotificationSchema = z.object({
  organization_name: z.string().min(1).meta({
    description: 'Suspended organization',
    example: 'Acme Viagens',
  }),
})
// turystack:end
