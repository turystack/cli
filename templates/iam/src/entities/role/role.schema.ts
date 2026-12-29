import { z } from 'zod'

import {
  NullableStringSchema,
  PrefixedIdSchema,
  RequiredStringSchema,
} from '@turystack/fields'

// turystack:if content_inputs
import {
  CONTENT_LOCALES,
  type ContentLocale,
  ROLE_KINDS,
} from '__SCOPE__/database'
// turystack:else
import { ROLE_KINDS } from '__SCOPE__/database'
// turystack:end

import { organizationSchema } from '@/entities/organization/organization.schema.js'

export const roleKindSchema = z.enum(ROLE_KINDS).meta({
  description: 'Who may hold the role',
  example: 'environment',
  id: 'RoleKind',
})

export const roleSchema = z.object({
  role_id: PrefixedIdSchema('rol').meta({
    description: 'Role id',
    example: 'rol_00UTbRnXx02ycDK28bqmNXUm',
  }),
  organization_id: organizationSchema.shape.organization_id.nullable().meta({
    description: 'Owner; null for a shipped role',
    example: null,
  }),
  kind: roleKindSchema,
  key: z.string().meta({
    description: 'Role key',
    example: 'owner',
  }),
  name: RequiredStringSchema({
    max: 80,
  }).meta({
    description: 'Display name',
    example: 'Owner',
  }),
  description: NullableStringSchema({
    max: 280,
  }).meta({
    description: 'Role editor text',
    example: 'Full access to the organization, including its members.',
  }),
  updated_at: z.date().meta({
    description: 'Last write instant; the row version event identifiers are built from',
    example: '2026-09-07T09:41:33.000Z',
  }),
})

// turystack:if content_inputs
function everyLanguageOf<TText extends z.ZodType>(text: TText) {
  return z.strictObject(
    Object.fromEntries(
      CONTENT_LOCALES.map((locale) => [
        locale,
        text,
      ]),
    ) as Record<ContentLocale, TText>,
  )
}

export const roleTextsSchema = z.strictObject({
  description: everyLanguageOf(
    RequiredStringSchema({
      max: 280,
    }),
  )
    .nullable()
    .meta({
      description: 'Role editor text in every language, or in none',
    }),
  name: everyLanguageOf(
    RequiredStringSchema({
      max: 80,
    }),
  ).meta({
    description: 'Display name in every language',
  }),
})

// turystack:end
export const roleEventDataSchema = roleSchema.pick({
  role_id: true,
  organization_id: true,
  kind: true,
  key: true,
  name: true,
  description: true,
})

export const roleUpdatedEventDataSchema = roleEventDataSchema.extend({
  changes: z
    .partialRecord(
      z.enum([
      ...roleEventDataSchema.keyof().options,
      'permissions',
    ]),
      z.object({
        after: z.unknown(),
        before: z.unknown(),
      }),
    )
    .meta({
      description: 'Changed fields, before and after',
    }),
})
