// turystack:file-if company
import { iamExceptions } from '__SCOPE__/iam'
import { z } from 'zod'

import { CanSchema } from '@turystack/fields'
import {
  defineRoute,
  failure,
  type MockContext,
} from '@turystack/nestjs-server/contract'
import {
  IdsSchema,
  ListSchema,
  PaginatedResponseSchema,
  PaginationSchema,
  QuerySchema,
  SearchSchema,
  SortSchema,
} from '@turystack/query-dsl'

import { invitationSchema } from '__SCOPE__/iam'
import { roleSchema } from '__SCOPE__/iam'
import { emptyBody } from '@/controllers/backoffice/iam/session/session.controller.contract.js'

export const invitationItem = invitationSchema
  .pick({
    invitation_id: true,
// turystack:if invite_to_email
    email: true,
// turystack:end
// turystack:if invite_to_phone
    phone: true,
// turystack:end
    status: true,
    expires_at: true,
    created_at: true,
  })
  .extend({
    role: roleSchema.pick({
      role_id: true,
      key: true,
      name: true,
    }),
    can: CanSchema([
      'resend',
      'revoke',
    ]),
  })
  .meta({
    id: 'Invitation',
  })

// turystack:if invite_link
export const issuedInvitationItem = invitationItem
  .extend({
    link: z.string().min(1).meta({
      description: 'Acceptance link, shown only now, to copy',
      example: 'https://auth.acme.com.br/invitation?token=k3Jf9xQ2',
    }),
  })
  .meta({
    id: 'IssuedInvitation',
  })

// turystack:end
export const invitationListQuery = QuerySchema({
  pagination: PaginationSchema({
    maxLimit: 50,
  }),
  role_id: IdsSchema({
    prefix: 'rol',
  }),
  search: SearchSchema({
    fields: [
// turystack:if invite_to_email
      'email',
// turystack:end
// turystack:if invite_to_phone
      'phone',
// turystack:end
    ],
  }),
  sort: SortSchema(
    [
      'created_at',
// turystack:if invite_to_email
      'email',
// turystack:end
      'expires_at',
// turystack:if invite_to_phone
      'phone',
// turystack:end
      'status',
    ],
    {
      default: [
        {
          direction: 'desc',
          field: 'created_at',
        },
      ],
    },
  ),
  status: ListSchema([
    'pending',
    'accepted',
    'revoked',
    'expired',
  ]),
})

export const invitationListResponse = PaginatedResponseSchema(invitationItem)

export const invitationPathParameters = invitationSchema.pick({
  invitation_id: true,
})

export const createInvitationBody = z
  .object({
// turystack:if invite_to_email && !invite_to_phone
    email: invitationSchema.shape.email.meta({
      description: 'Address to invite',
      example: 'bia@acme.com.br',
    }),
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
    phone: invitationSchema.shape.phone.meta({
      description: 'E.164 number to invite',
      example: '+5511998877665',
    }),
// turystack:end
// turystack:if invite_to_email && invite_to_phone
    email: invitationSchema.shape.email.unwrap().optional().meta({
      description: 'Address to invite',
      example: 'bia@acme.com.br',
    }),
    phone: invitationSchema.shape.phone.unwrap().optional().meta({
      description: 'E.164 number to invite',
      example: '+5511998877665',
    }),
// turystack:end
    role_id: roleSchema.shape.role_id.meta({
      description: 'Role the person will hold',
      example: 'rol_00UTbRnXx02ycDK28bqmNXUm',
    }),
  })
  .strict()
// turystack:if invite_to_email && invite_to_phone && invite_send_choice
  .refine((body) => (body.email === undefined) !== (body.phone === undefined), {
    message: 'an address or a number, one of them',
    path: [
      'email',
    ],
  })
// turystack:end
// turystack:if invite_to_email && invite_to_phone && !invite_send_choice
  .refine((body) => body.email !== undefined || body.phone !== undefined, {
    message: 'an address, a number or both',
    path: [
      'email',
    ],
  })
// turystack:end

type Invitation = z.input<typeof invitationItem>
// turystack:if invite_link

type IssuedInvitation = z.input<typeof issuedInvitationItem>

const ACCEPTANCE_LINK =
  'https://auth.acme.com.br/invitation?token=k3Jf9xQ2'
// turystack:end

const OPEN = {
  resend: {
    allowed: true,
    reason: null,
  },
  revoke: {
    allowed: true,
    reason: null,
  },
}

const CLOSED = {
  resend: {
    allowed: false,
    reason: 'iam.invitation_closed',
  },
  revoke: {
    allowed: false,
    reason: 'iam.invitation_closed',
  },
}

const TEAM_ROLE = {
  key: 'suporte',
  name: 'Suporte',
  role_id: 'rol_00UTbRnXx02ycDK28bqmNXUq',
}

const INVITATIONS: Invitation[] = [
  {
    can: OPEN,
    created_at: new Date('2026-09-01T14:20:02.000Z'),
// turystack:if invite_to_email
    email: 'bia@acme.com.br',
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
    phone: '+5511998877665',
// turystack:end
// turystack:if invite_to_phone && invite_to_email
    phone: null,
// turystack:end
    expires_at: new Date('2026-09-08T14:20:02.000Z'),
    invitation_id: 'ivt_00UTbTTDU02sfpk6uHV95NzM',
    role: TEAM_ROLE,
    status: 'pending',
  },
  {
    can: CLOSED,
    created_at: new Date('2026-08-20T10:00:00.000Z'),
// turystack:if invite_to_email
    email: 'caio@acme.com.br',
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
    phone: '+5511998877666',
// turystack:end
// turystack:if invite_to_phone && invite_to_email
    phone: null,
// turystack:end
    expires_at: new Date('2026-08-27T10:00:00.000Z'),
    invitation_id: 'ivt_00UTbTV5N02vhNxi2wmgMYbI',
    role: TEAM_ROLE,
    status: 'accepted',
  },
]

export function page(data: Invitation[]) {
  return {
    data,
    meta: {
      limit: 20,
      mode: 'page' as const,
      page: 1,
      total_items: data.length,
      total_pages: data.length === 0 ? 0 : 1,
    },
  }
}

function invitationOf(id: string | undefined): Invitation {
  const [first] = INVITATIONS

  return (
    INVITATIONS.find((invitation) => invitation.invitation_id === id) ??
    (first as Invitation)
  )
}

const NOT_FOUND = iamExceptions.invitationNotFound

const CLOSED_FAILURE = iamExceptions.invitationClosed

export const invitationBackofficeRoutes = [
  defineRoute({
    audience: 'backoffice',
    description: 'Lists the invitations, newest first.',
    exceptions: [],
    kind: 'list',
    method: 'GET',
    mocks: {
      default: page(INVITATIONS),
      empty: page([]),
    },
    operationId: 'listInvitations',
    path: 'invitations',
    query: invitationListQuery,
    response: invitationListResponse,
    summary: 'List Invitations',
    tag: 'Invitation',
  }),
  defineRoute({
    audience: 'backoffice',
    body: createInvitationBody,
    description: 'Invites a team member, with a role.',
    exceptions: [
      iamExceptions.alreadyMember,
      iamExceptions.invitationPending,
    ],
    kind: 'create',
    method: 'POST',
    mocks: {
      default: ({
        body,
      }: MockContext<z.output<typeof createInvitationBody>>) => {
// turystack:if invite_link
        const invitation: IssuedInvitation = {
// turystack:else
        const invitation: Invitation = {
// turystack:end
          can: OPEN,
          created_at: new Date('2026-09-07T09:41:33.000Z'),
// turystack:if invite_to_email && !invite_to_phone
          email: body.email,
// turystack:end
// turystack:if invite_to_email && invite_to_phone
          email: body.email ?? null,
// turystack:end
          expires_at: new Date('2026-09-14T09:41:33.000Z'),
          invitation_id: 'ivt_00UTbTXM202yitWDEXlNBKTo',
// turystack:if invite_link
          link: ACCEPTANCE_LINK,
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
          phone: body.phone,
// turystack:end
// turystack:if invite_to_phone && invite_to_email
          phone: body.phone ?? null,
// turystack:end
          role: TEAM_ROLE,
          status: 'pending',
        }

        return invitation
      },
      error: failure(
        400,
        'validation.invalid_payload',
// turystack:if invite_to_phone
        'Informe um contato válido.',
// turystack:else
        'Informe um e-mail válido.',
// turystack:end
      ),
      pending: iamExceptions.invitationPending,
    },
    operationId: 'inviteMember',
    path: 'invitations',
// turystack:if invite_link
    response: issuedInvitationItem,
// turystack:else
    response: invitationItem,
// turystack:end
    status: 201,
    summary: 'Invite Person',
    tag: 'Invitation',
  }),
  defineRoute({
    audience: 'backoffice',
    description: 'One invitation, with what can be done with it now.',
    exceptions: [
      iamExceptions.invitationNotFound,
    ],
    method: 'GET',
    mocks: {
      blocked: ({ pathParameters }: MockContext<unknown>) => ({
        ...invitationOf(pathParameters.invitation_id),
        can: CLOSED,
        status: 'accepted' as const,
      }),
      default: ({ pathParameters }: MockContext<unknown>) =>
        invitationOf(pathParameters.invitation_id),
      error: NOT_FOUND,
    },
    operationId: 'getInvitation',
    path: 'invitations/{invitation_id}',
    pathParameters: invitationPathParameters,
    response: invitationItem,
    summary: 'Get Invitation',
    tag: 'Invitation',
  }),
  defineRoute({
    audience: 'backoffice',
    body: emptyBody,
    can: 'guarded',
    description: 'Resends an invitation with a new link and deadline.',
    exceptions: [
      iamExceptions.invitationClosed,
      iamExceptions.invitationNotFound,
    ],
    impact: 'none',
    method: 'POST',
    mocks: {
      default: ({ pathParameters }: MockContext<unknown>) => ({
        ...invitationOf(pathParameters.invitation_id),
        expires_at: new Date('2026-09-14T09:41:33.000Z'),
// turystack:if invite_link
        link: ACCEPTANCE_LINK,
// turystack:end
        status: 'pending' as const,
      }),
      denied: CLOSED_FAILURE,
      error: NOT_FOUND,
    },
    operationId: 'resendInvitation',
    path: 'invitations/{invitation_id}:resend',
    pathParameters: invitationPathParameters,
// turystack:if invite_link
    response: issuedInvitationItem,
// turystack:else
    response: invitationItem,
// turystack:end
    status: 200,
    summary: 'Resend Invitation',
    tag: 'Invitation',
  }),
  defineRoute({
    audience: 'backoffice',
    body: emptyBody,
    can: 'guarded',
    description: 'Revokes a pending invitation.',
    exceptions: [
      iamExceptions.invitationClosed,
      iamExceptions.invitationNotFound,
    ],
    impact: 'none',
    method: 'POST',
    mocks: {
      default: ({ pathParameters }: MockContext<unknown>) => {
        const revoked: Invitation = {
          ...invitationOf(pathParameters.invitation_id),
          can: CLOSED,
          status: 'revoked',
        }

        return revoked
      },
      denied: CLOSED_FAILURE,
      error: NOT_FOUND,
    },
    operationId: 'revokeInvitation',
    path: 'invitations/{invitation_id}:revoke',
    pathParameters: invitationPathParameters,
    response: invitationItem,
    status: 200,
    summary: 'Revoke Invitation',
    tag: 'Invitation',
  }),
]

export type CreateInvitationBody = z.infer<typeof createInvitationBody>
export type InvitationItem = z.infer<typeof invitationItem>
// turystack:if invite_link
export type IssuedInvitationItem = z.infer<typeof issuedInvitationItem>
// turystack:end
export type InvitationListResponse = z.infer<typeof invitationListResponse>
