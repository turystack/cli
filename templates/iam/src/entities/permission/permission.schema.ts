import { z } from 'zod'

import { PrefixedIdSchema } from '@turystack/fields'

import { AUDIENCES } from '__SCOPE__/database'

import {
  PERMISSION_GROUPS,
  PERMISSION_KEYS,
} from '@/entities/permission/permission.constants.js'

export const permissionAudienceSchema = z.enum(AUDIENCES).meta({
  description: 'Audience owning the key',
  example: 'console',
  id: 'PermissionAudience',
})

export const permissionKeySchema = z.enum(PERMISSION_KEYS).meta({
  description: 'Key, <audience>:<resource>.<action>',
// turystack:if workspaces
  example: 'console:workspace.create',
// turystack:else
  example: 'console:member.invite',
// turystack:end
  id: 'PermissionKey',
})

export const permissionGroupSchema = z.enum(PERMISSION_GROUPS).meta({
  description: 'Scope the role editor groups the key under',
// turystack:if workspaces
  example: 'workspace',
// turystack:else
  example: 'member',
// turystack:end
  id: 'PermissionGroup',
})

export const permissionSchema = z.object({
  permission_id: PrefixedIdSchema('prm').meta({
    description: 'Permission id',
    example: 'prm_00UTbRf9702sxuabjI9LW0v2',
  }),
  key: z.string().meta({
    description: 'Key, <audience>:<resource>.<action>',
// turystack:if workspaces
    example: 'console:workspace.create',
// turystack:else
    example: 'console:member.invite',
// turystack:end
  }),
  audience: permissionAudienceSchema,
  description: z.string().meta({
    description: 'Role editor text',
// turystack:if workspaces
    example: 'Create a workspace inside the organization.',
// turystack:else
    example: 'Invite a member to the organization.',
// turystack:end
  }),
})

export const permissionEntrySchema = permissionSchema
  .pick({
    audience: true,
    description: true,
  })
  .extend({
    group: permissionGroupSchema,
    is_always_granted: z.boolean().meta({
      description: 'Whether every role gives the key, so nobody chooses it',
      example: false,
    }),
    key: permissionKeySchema,
    title: z.string().meta({
      description: 'Role editor title',
// turystack:if workspaces
      example: 'Create workspaces',
// turystack:else
      example: 'Invite members',
// turystack:end
    }),
  })
