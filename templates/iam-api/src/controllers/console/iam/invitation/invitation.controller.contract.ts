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
// turystack:if workspaces
import { workspaceSchema } from '__SCOPE__/iam'
// turystack:end
import { emptyBody } from '@/controllers/console/iam/session/session.controller.contract.js'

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
// turystack:if workspaces
    workspace: workspaceSchema
      .pick({
        workspace_id: true,
        name: true,
      })
      .nullable(),
// turystack:end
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
      description: 'Role the membership will carry',
      example: 'rol_00UTbRnXx02ycDK28bqmNXUm',
    }),
// turystack:if invite_workspace_choice
    workspace_id: workspaceSchema.shape.workspace_id
      .nullable()
      .optional()
      .meta({
        description: 'Workspace; none covers the organization',
        example: null,
      }),
// turystack:end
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

const MEMBER_ROLE = {
  key: 'member',
  name: 'Membro',
  role_id: 'rol_00UTbRpot02sfVDyugrZeHey',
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
    role: MEMBER_ROLE,
    status: 'pending',
// turystack:if workspaces
    workspace: null,
// turystack:end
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
    role: MEMBER_ROLE,
    status: 'accepted',
// turystack:if workspaces
    workspace: {
      name: 'Financeiro',
      workspace_id: 'wks_00UTbSUAG02x9PFtylfv9KaG',
    },
// turystack:end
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

export const invitationConsoleRoutes = [
  defineRoute({
    audience: 'console',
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
    audience: 'console',
    body: createInvitationBody,
    description: 'Invites a person with a role.',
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
          role: MEMBER_ROLE,
          status: 'pending',
// turystack:if workspaces
          workspace: null,
// turystack:end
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
    audience: 'console',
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
    audience: 'console',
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
    audience: 'console',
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
