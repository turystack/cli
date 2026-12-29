import { z } from 'zod'

// turystack:if email
import { EmailSchema, PersonNameSchema, PrefixedIdSchema } from '@turystack/fields'
// turystack:else
import { PersonNameSchema, PrefixedIdSchema } from '@turystack/fields'
// turystack:end
import { keyBy } from '@turystack/utils'

// turystack:if phone
const E164_PHONE = /^\+[1-9]\d{7,14}$/u

// turystack:end
const ZONE_SHAPE = /^[A-Za-z][\w+-]*(?:\/[\w+-]+)*$/u

const KNOWN_ZONES = keyBy(
  [
    ...Intl.supportedValuesOf('timeZone'),
    'UTC',
  ],
  (zone) => zone.toLowerCase(),
)

function canonicalTimeZone(value: string): string | undefined {
  const shaped = ZONE_SHAPE.test(value)

  if (!shaped) {
    return undefined
  }

  const listed = KNOWN_ZONES.get(value.toLowerCase())

  if (listed !== undefined) {
    return listed
  }

  try {
    return new Intl.DateTimeFormat('en', {
      timeZone: value,
    }).resolvedOptions().timeZone
  } catch (error) {
    if (error instanceof RangeError) {
      return undefined
    }

    throw error
  }
}

export const userTimeZoneSchema = z
  .string()
  .refine((value) => canonicalTimeZone(value) !== undefined, {
    error: '',
    params: {
      code: 'invalid_time_zone',
    },
  })
  .overwrite((value) => canonicalTimeZone(value) ?? value)
  .meta({
    description: 'IANA time zone',
    example: 'America/Sao_Paulo',
  })

export const userAvatarUploadSchema = z
  .string()
  .regex(/^temp\/[^/]+\/user-avatar\/[A-Za-z0-9][A-Za-z0-9._-]*$/u)
  .meta({
    description: 'Upload key from sign-upload',
    example:
      'temp/usr_00UTbTGAj02vptbQdLyYx7M8/user-avatar/0193a2c5-9c3d-7bb0-8c22-3d4e5f6a7b02.png',
  })

export const userSchema = z.object({
  user_id: PrefixedIdSchema('usr').meta({
    description: 'User id',
    example: 'usr_00UTbTGAj02vptbQdLyYx7M8',
  }),
  name: PersonNameSchema().meta({
    description: 'Display name',
    example: 'Ana Ribeiro',
  }),
  avatar_url: z.url().nullable().meta({
    description: 'Public address of the photo; null when none',
    example:
      'https://files.acme.com/users/usr_00UTbTGAj02vptbQdLyYx7M8/user-avatar/usr_00UTbTGAj02vptbQdLyYx7M8/0193a2c5-9c3d-7bb0-8c22-3d4e5f6a7b02.png',
  }),
// turystack:if email_required
  email: EmailSchema().meta({
    description: 'Lower-cased address',
    example: 'ana@acme.com',
  }),
// turystack:end
// turystack:if email && !email_required
  email: EmailSchema().nullable().meta({
    description: 'Lower-cased address; null when none',
    example: 'ana@acme.com',
  }),
// turystack:end
// turystack:if phone_required
  phone: z.string().trim().regex(E164_PHONE).meta({
    description: 'E.164 number',
    example: '+5511998877665',
  }),
// turystack:end
// turystack:if phone && !phone_required
  phone: z
    .string()
    .trim()
    .regex(E164_PHONE)
    .nullable()
    .meta({
      description: 'E.164 number',
      example: '+5511998877665',
    }),
// turystack:end
// turystack:if sign_in_password
  password_hash: z.string().nullable().meta({
    description: 'Hashed password; null when none',
    example:
      '4e1f8a2c9b7d3e5f60a1c8b2d4e9f7a3:7b3d9f1e5a2c8e4b6d0f2a9c1e7b5d3f',
  }),
// turystack:end
  time_zone: userTimeZoneSchema,
  locale: z.string().meta({
    description: 'BCP 47 locale',
    example: 'pt-BR',
  }),
// turystack:if sign_in_password
  failed_sign_in_attempts: z.number().int().meta({
    description: 'Wrong passwords since the last right one',
    example: 0,
  }),
// turystack:end
// turystack:if email
  email_verified_at: z.date().nullable().meta({
    description: 'E-mail verification',
    example: '2026-09-01T14:22:10.000Z',
  }),
// turystack:end
// turystack:if phone_proof
  phone_verified_at: z.date().nullable().meta({
    description: 'Phone verification',
    example: '2026-09-01T14:22:10.000Z',
  }),
// turystack:end
// turystack:if phone && !phone_proof
  phone_verified_at: z.date().nullable().meta({
    description: 'Phone verification; null while no SMS channel exists',
    example: null,
  }),
// turystack:end
// turystack:if sign_in_password
  password_changed_at: z.date().nullable().meta({
    description: 'Last password change',
    example: '2026-09-01T14:20:02.000Z',
  }),
// turystack:end
  last_signed_in_at: z.date().nullable().meta({
    description: 'Last sign-in',
    example: '2026-09-07T09:41:33.000Z',
  }),
// turystack:if sign_in_password
  sign_in_unlocks_at: z.date().nullable().meta({
    description: 'When a password sign-in is allowed again; null when not locked',
    example: null,
  }),
// turystack:end
  created_at: z.date().meta({
    description: 'Insert instant',
    example: '2026-09-01T14:20:02.000Z',
  }),
  updated_at: z.date().meta({
    description: 'Last write instant; the row version event identifiers are built from',
    example: '2026-09-01T14:20:02.000Z',
  }),
})

// turystack:if invite_to_phone
export const userInvitedPhoneSchema = z.string().trim().regex(E164_PHONE)

// turystack:end
// turystack:if phone_proof
// What a person types to say which account is theirs: a contact a code proves.
export const userIdentifierSchema = z
// turystack:if email_proof
  .union([
    EmailSchema(),
    z.string().trim().regex(E164_PHONE),
  ])
  .meta({
    description: 'Address or E.164 number of the account',
    example: '+5511998877665',
  })
// turystack:else
  .string()
  .trim()
  .regex(E164_PHONE)
  .meta({
    description: 'E.164 number of the account',
    example: '+5511998877665',
  })
// turystack:end

// turystack:end
export const userEventDataSchema = userSchema.pick({
  user_id: true,
  name: true,
  avatar_url: true,
// turystack:if email
  email: true,
// turystack:end
// turystack:if phone
  phone: true,
// turystack:end
  time_zone: true,
  locale: true,
// turystack:if sign_in_password
  failed_sign_in_attempts: true,
// turystack:end
// turystack:if email
  email_verified_at: true,
// turystack:end
// turystack:if phone
  phone_verified_at: true,
// turystack:end
// turystack:if sign_in_password
  password_changed_at: true,
// turystack:end
  last_signed_in_at: true,
// turystack:if sign_in_password
  sign_in_unlocks_at: true,
// turystack:end
  created_at: true,
})

export const userUpdatedEventDataSchema = userEventDataSchema.extend({
  changes: z
    .partialRecord(
      userEventDataSchema.keyof(),
      z.object({
        after: z.unknown(),
        before: z.unknown(),
      }),
    )
    .meta({
      description: 'Changed fields, before and after',
    }),
})

// turystack:if email_proof
export const userEmailChangedNotificationSchema = z.object({
  email: z.string().min(1).meta({
    description: 'New sign-in e-mail',
    example: 'ana@acme.test',
  }),
})
// turystack:end
// turystack:if sign_in_password && notice_email

export const userPasswordChangedNotificationSchema = userSchema.pick({
  user_id: true,
})
// turystack:end
// turystack:if email_proof && phone_proof

export const userPhoneChangedNotificationSchema = z.object({
  phone: z.string().min(1).meta({
    description: 'New phone, masked',
    example: '•••• 7665',
  }),
})
// turystack:end
// turystack:if customer_by_team

export const userCustomerAccountNotificationSchema = userSchema.pick({
  user_id: true,
})
// turystack:end
