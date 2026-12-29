// turystack:file-if sign_in_social
import { z } from 'zod'

import { PrefixedIdSchema } from '@turystack/fields'

import { SOCIAL_PROVIDERS } from '__SCOPE__/database'

import { userSchema } from '@/entities/user/user.schema.js'

export const userSocialIdentityProviderSchema = z.enum(SOCIAL_PROVIDERS).meta({
  description: 'Identity provider',
  example: '__SOCIAL_PROVIDER__',
  id: 'UserSocialIdentityProvider',
})

export const userSocialIdentityProfileSchema = z.object({
  email: z.string().nullable().meta({
    description: 'Address the provider asserts',
    example: 'ana@acme.com',
  }),
  email_verified: z.boolean().meta({
    description: 'Whether the provider vouches the person owns the address',
    example: true,
  }),
  id: z.string().meta({
    description: 'Subject the provider asserts',
    example: '104729183746501928374',
  }),
  name: z.string().nullable().optional().meta({
    description: 'Name the provider asserts',
    example: 'Ana Ribeiro',
  }),
  provider: userSocialIdentityProviderSchema,
})

export const userSocialIdentitySchema = z.object({
  user_social_identity_id: PrefixedIdSchema('usi').meta({
    description: 'Social identity id',
    example: 'usi_00UTbTGAT02vptbQdLyYx7M8',
  }),
  user_id: userSchema.shape.user_id.meta({
    description: 'Owner',
    example: 'usr_00UTbTGAj02vptbQdLyYx7M8',
  }),
  provider: userSocialIdentityProviderSchema,
  provider_user_id: z.string().meta({
    description: 'Subject the provider asserts',
    example: '104729183746501928374',
  }),
  provider_email: z.string().nullable().meta({
    description: 'Address asserted at link, never verified',
    example: 'ana@acme.com',
  }),
  last_used_at: z.date().nullable().meta({
    description: 'Last sign-in through it',
    example: '2026-09-07T09:41:33.000Z',
  }),
  created_at: z.date().meta({
    description: 'Insert instant',
    example: '2026-09-03T11:02:47.000Z',
  }),
})

export const userSocialIdentityEventDataSchema = userSocialIdentitySchema
