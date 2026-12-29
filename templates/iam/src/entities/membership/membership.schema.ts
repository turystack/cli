// turystack:file-if company
import { z } from 'zod'

import { PrefixedIdSchema } from '@turystack/fields'

import { MEMBERSHIP_STATUSES } from '__SCOPE__/database'

import { organizationSchema } from '@/entities/organization/organization.schema.js'
import { roleSchema } from '@/entities/role/role.schema.js'
import { userSchema } from '@/entities/user/user.schema.js'
// turystack:if workspaces
import { workspaceSchema } from '@/entities/workspace/workspace.schema.js'
// turystack:end

export const membershipStatusSchema = z.enum(MEMBERSHIP_STATUSES).meta({
  description: 'Membership status',
  example: 'active',
  id: 'MembershipStatus',
})

export const membershipSchema = z.object({
  membership_id: PrefixedIdSchema('mbr').meta({
    description: 'Membership id',
    example: 'mbr_00UTbSdqC02wF1qAH06PRpRo',
  }),
  user_id: userSchema.shape.user_id.meta({
    description: 'Member',
    example: 'usr_00UTbTGAj02vptbQdLyYx7M8',
  }),
  organization_id: organizationSchema.shape.organization_id.meta({
    description: 'Organization',
    example: 'org_00UTbS6uO030GzsnP45TGzmy',
  }),
// turystack:if workspaces
  workspace_id: workspaceSchema.shape.workspace_id.nullable().meta({
    description: 'Workspace; null covers the whole organization',
    example: null,
  }),
// turystack:end
  role_id: roleSchema.shape.role_id.meta({
    description: 'Role held',
    example: 'rol_00UTbRnXx02ycDK28bqmNXUm',
  }),
  status: membershipStatusSchema,
  created_at: z.date().meta({
    description: 'When access began',
    example: '2026-09-01T14:25:40.000Z',
  }),
  updated_at: z.date().meta({
    description: 'Last write instant; the row version event identifiers are built from',
    example: '2026-09-01T14:25:40.000Z',
  }),
})

export const membershipEventDataSchema = membershipSchema.pick({
  membership_id: true,
  user_id: true,
  organization_id: true,
// turystack:if workspaces
  workspace_id: true,
// turystack:end
  role_id: true,
  status: true,
  created_at: true,
})

export const membershipRoleChangedEventDataSchema = membershipEventDataSchema.extend({
  changes: z
    .partialRecord(
      membershipEventDataSchema.keyof(),
      z.object({
        after: z.unknown(),
        before: z.unknown(),
      }),
    )
    .meta({
      description: 'Changed fields, before and after',
    }),
})
