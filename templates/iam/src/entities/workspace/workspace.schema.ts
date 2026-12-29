// turystack:file-if workspaces
import { z } from 'zod'

import { PrefixedIdSchema, RequiredStringSchema } from '@turystack/fields'

import { organizationSchema } from '@/entities/organization/organization.schema.js'

export const workspaceSchema = z.object({
  workspace_id: PrefixedIdSchema('wks').meta({
    description: 'Workspace id',
    example: 'wks_00UTbSSHa02u9JdR1lZSjsKO',
  }),
  organization_id: organizationSchema.shape.organization_id.meta({
    description: 'Owner',
    example: 'org_00UTbS6uO030GzsnP45TGzmy',
  }),
  name: z.string().meta({
    description: 'Display name',
    example: 'Operações',
  }),
  slug: z.string().meta({
    description: 'Slug',
    example: 'operacoes',
  }),
  is_default: z.boolean().meta({
    description: 'Landing workspace',
    example: true,
  }),
  updated_at: z.date().meta({
    description: 'Last write instant; the row version event identifiers are built from',
    example: '2026-09-07T09:41:33.000Z',
  }),
})

export const workspaceInputSchema = z
  .object({
  name: RequiredStringSchema({
    max: 120,
  }).meta({
    description: 'Display name',
    example: 'Operações',
  }),
})
  .strict()

export const workspaceEventDataSchema = workspaceSchema.pick({
  workspace_id: true,
  organization_id: true,
  name: true,
  slug: true,
  is_default: true,
})

export const workspaceUpdatedEventDataSchema = workspaceEventDataSchema.extend({
  changes: z
    .partialRecord(
      workspaceEventDataSchema.keyof(),
      z.object({
        after: z.unknown(),
        before: z.unknown(),
      }),
    )
    .meta({
      description: 'Changed fields, before and after',
    }),
})
