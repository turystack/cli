import { z } from 'zod'

import { PrefixedIdSchema } from '@turystack/fields'

import { AUDIENCES } from '__SCOPE__/database'

import {
  PERMISSION_GROUPS,
  PERMISSION_KEYS,
} from '@/entities/permission/permission.constants.js'

export const permissionAudienceSchema = z.enum(AUDIENCES).meta({
  description: 'Audience owning the key',
  example: 'backoffice',
  id: 'PermissionAudience',
})

export const permissionKeySchema = z.enum(PERMISSION_KEYS).meta({
  description: 'Key, <audience>:<resource>.<action>',
  example: 'backoffice:member.invite',
  id: 'PermissionKey',
})

export const permissionGroupSchema = z.enum(PERMISSION_GROUPS).meta({
  description: 'Scope the role editor groups the key under',
  example: 'member',
  id: 'PermissionGroup',
})

export const permissionSchema = z.object({
  permission_id: PrefixedIdSchema('prm').meta({
    description: 'Permission id',
    example: 'prm_00UTbRf9702sxuabjI9LW0v2',
  }),
  key: z.string().meta({
    description: 'Key, <audience>:<resource>.<action>',
    example: 'backoffice:member.invite',
  }),
  audience: permissionAudienceSchema,
  description: z.string().meta({
    description: 'Role editor text',
    example: 'Invite a member to the team.',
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
      example: 'Invite members',
    }),
  })
