import { z } from 'zod'

// turystack:if invite_to_email
import { EmailSchema, PrefixedIdSchema } from '@turystack/fields'
// turystack:else
import { PrefixedIdSchema } from '@turystack/fields'
// turystack:end

import { INVITATION_STATUSES } from '__SCOPE__/database'

import { organizationSchema } from '@/entities/organization/organization.schema.js'
import { roleSchema } from '@/entities/role/role.schema.js'
// turystack:if invite_to_phone
import { userInvitedPhoneSchema, userSchema } from '@/entities/user/user.schema.js'
// turystack:else
import { userSchema } from '@/entities/user/user.schema.js'
// turystack:end
// turystack:if workspaces
import { workspaceSchema } from '@/entities/workspace/workspace.schema.js'
// turystack:end

export const invitationStatusSchema = z.enum(INVITATION_STATUSES).meta({
  description: 'Invitation status',
  example: 'pending',
  id: 'InvitationStatus',
})

export const invitationSchema = z.object({
  invitation_id: PrefixedIdSchema('ivt').meta({
    description: 'Invitation id',
    example: 'ivt_00UTbTTDU02sfpk6uHV95NzM',
  }),
// turystack:if workspaces
  organization_id: organizationSchema.shape.organization_id.meta({
    description: 'Organization being joined',
    example: 'org_00UTbS6uO030GzsnP45TGzmy',
  }),
  workspace_id: workspaceSchema.shape.workspace_id.nullable().meta({
    description: 'Workspace; null covers the whole organization',
    example: null,
  }),
// turystack:else
  organization_id: organizationSchema.shape.organization_id.meta({
    description: 'Organization being joined',
    example: 'org_00UTbS6uO030GzsnP45TGzmy',
  }),
// turystack:end
  role_id: roleSchema.shape.role_id.meta({
    description: 'Role the membership will carry',
    example: 'rol_00UTbRnXx02ycDK28bqmNXUm',
  }),
  user_id: userSchema.shape.user_id.nullable().meta({
    description: 'Who accepted; null until then',
    example: null,
  }),
// turystack:if invite_to_email && !invite_to_phone
  email: EmailSchema().meta({
    description: 'Lower-cased address invited',
    example: 'bia@acme.com',
  }),
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
  phone: userInvitedPhoneSchema.meta({
    description: 'E.164 number invited',
    example: '+5511998877665',
  }),
// turystack:end
// turystack:if invite_to_email && invite_to_phone
  email: EmailSchema().nullable().meta({
    description: 'Lower-cased address invited; null when only a number was',
    example: 'bia@acme.com',
  }),
  phone: userInvitedPhoneSchema.nullable().meta({
    description: 'E.164 number invited; null when only an address was',
    example: null,
  }),
// turystack:end
  token_hash: z.string().meta({
    description: 'SHA-256 hex of the link token',
    example: '9f2c4e1a7b3d5f60a8e1c4b7d2f9e3a15d8a1f3c7e9b2d4f6a0c8e1b3d5f7a9c',
  }),
// turystack:if invite_proof && invite_to_email
  email_proof_hash: z.string().nullable().meta({
    description: 'SHA-256 hex of what the link proves the address with',
    example: null,
  }),
// turystack:end
// turystack:if invite_proof && invite_to_phone
  phone_proof_hash: z.string().nullable().meta({
    description: 'SHA-256 hex of what the link proves the number with',
    example: null,
  }),
// turystack:end
  status: invitationStatusSchema,
  expires_at: z.date().meta({
    description: 'When the offer lapses',
    example: '2026-09-08T14:20:02.000Z',
  }),
  accepted_at: z.date().nullable().meta({
    description: 'Acceptance; null until then',
    example: null,
  }),
  revoked_at: z.date().nullable().meta({
    description: 'Withdrawal; null unless revoked',
    example: null,
  }),
  created_at: z.date().meta({
    description: 'When it was sent',
    example: '2026-09-01T14:20:02.000Z',
  }),
  updated_at: z.date().meta({
    description: 'Last write instant; the row version event identifiers are built from',
    example: '2026-09-01T14:20:02.000Z',
  }),
})

export const invitationTokenSchema = z.string().min(1).meta({
  description: 'Token from the invitation link',
  example: 'k3Jf9xQ2…',
})

export const invitationEventDataSchema = invitationSchema.pick({
  invitation_id: true,
  organization_id: true,
// turystack:if workspaces
  workspace_id: true,
// turystack:end
  role_id: true,
  user_id: true,
// turystack:if invite_to_email
  email: true,
// turystack:end
// turystack:if invite_to_phone
  phone: true,
// turystack:end
  status: true,
  expires_at: true,
  accepted_at: true,
  revoked_at: true,
  created_at: true,
})

// turystack:if invite_email || invite_whatsapp
export const invitationNotificationSchema = z.object({
  link: z.string().min(1).meta({
    description: 'Acceptance link',
    example: 'https://auth.acme.test/invitation?token=k3Jf9xQ2',
  }),
  organization_name: z.string().meta({
    description: 'Inviting organization',
    example: 'Acme',
  }),
  token: invitationTokenSchema,
})
// turystack:end
