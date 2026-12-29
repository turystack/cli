import { z } from 'zod'

import { PrefixedIdSchema } from '@turystack/fields'

import { roleAudienceSchema, roleSchema } from '@/entities/role/role.schema.js'
import { userSchema } from '@/entities/user/user.schema.js'

export const userRoleSchema = z.object({
  user_role_id: PrefixedIdSchema('uro').meta({
    description: 'User role id',
    example: 'uro_00UTbSdqC02wF1qAH06PRpRo',
  }),
  user_id: userSchema.shape.user_id.meta({
    description: 'Who holds it',
    example: 'usr_00UTbTGAj02vptbQdLyYx7M8',
  }),
  role_id: roleSchema.shape.role_id.meta({
    description: 'Role held',
    example: 'rol_00UTbRnXx02ycDK28bqmNXUm',
  }),
  audience: roleAudienceSchema,
  created_at: z.date().meta({
    description: 'When access began',
    example: '2026-09-01T14:25:40.000Z',
  }),
  updated_at: z.date().meta({
    description: 'Last write instant; the row version event identifiers are built from',
    example: '2026-09-01T14:25:40.000Z',
  }),
})

export const userRoleEventDataSchema = userRoleSchema.pick({
  user_role_id: true,
  user_id: true,
  role_id: true,
  audience: true,
  created_at: true,
})

export const userRoleChangedEventDataSchema = userRoleEventDataSchema.extend({
  changes: z
    .partialRecord(
      userRoleEventDataSchema.keyof(),
      z.object({
        after: z.unknown(),
        before: z.unknown(),
      }),
    )
    .meta({
      description: 'Changed fields, before and after',
    }),
})
