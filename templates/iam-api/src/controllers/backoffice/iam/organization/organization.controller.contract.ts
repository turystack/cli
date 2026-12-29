// turystack:file-if company
import { iamExceptions } from '__SCOPE__/iam'
import { z } from 'zod'

import { ActionImpactSchema, CanSchema } from '@turystack/fields'
import {
  defineRoute,
// turystack:if company_invite_only
  failure,
// turystack:end
  type MockContext,
} from '@turystack/nestjs-server/contract'
import {
  ListSchema,
  PaginatedResponseSchema,
  PaginationSchema,
  QuerySchema,
  SearchSchema,
  SortSchema,
} from '@turystack/query-dsl'

// turystack:if company_invite_only
import { invitationItem, invitationListQuery, invitationListResponse, invitationPathParameters, page } from '@/controllers/backoffice/iam/invitation/invitation.controller.contract.js'
// turystack:if invite_link
import { issuedInvitationItem } from '@/controllers/backoffice/iam/invitation/invitation.controller.contract.js'
// turystack:end
// turystack:end
import { memberItem, memberListQuery } from '@/controllers/backoffice/iam/member/member.controller.contract.js'
import { emptyBody } from '@/controllers/backoffice/iam/session/session.controller.contract.js'
// turystack:if company_invite_only
import { invitationSchema } from '__SCOPE__/iam'
// turystack:end
import { organizationSchema } from '__SCOPE__/iam'

export const platformOrganizationItem = organizationSchema
  .pick({
    organization_id: true,
    kind: true,
    name: true,
    slug: true,
// turystack:if workspaces
    workspace_mode: true,
// turystack:end
    status: true,
    created_at: true,
  })
  .extend({
    can: CanSchema([
      'reinstate',
      'suspend',
    ]),
  })
  .meta({
    id: 'PlatformOrganization',
  })

export const platformOrganizationListQuery = QuerySchema({
  kind: ListSchema([
    'customer',
    'platform',
  ]),
  pagination: PaginationSchema({
    maxLimit: 50,
  }),
  search: SearchSchema({
    fields: [
      'name',
      'slug',
    ],
  }),
  sort: SortSchema(
    [
      'created_at',
      'name',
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
    'active',
    'suspended',
  ]),
})

export const platformOrganizationListResponse = PaginatedResponseSchema(
  platformOrganizationItem,
)

export const organizationImpactQuery = z.object({
  action: z
    .enum([
      'suspend',
    ])
    .meta({
      description: 'Action whose radius is read',
      example: 'suspend',
    }),
})

export const organizationImpactResponse = ActionImpactSchema()

export const organizationMemberListResponse =
  PaginatedResponseSchema(memberItem)

// turystack:if company_invite_only
export const inviteFirstOwnerBody = z
  .object({
// turystack:if invite_to_email && !invite_to_phone
    email: invitationSchema.shape.email.meta({
      description: 'Address of the first owner',
      example: 'bia@acme.com.br',
    }),
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
    phone: invitationSchema.shape.phone.meta({
      description: 'E.164 number of the first owner',
      example: '+5511998877665',
    }),
// turystack:end
// turystack:if invite_to_email && invite_to_phone
    email: invitationSchema.shape.email.unwrap().optional().meta({
      description: 'Address of the first owner',
      example: 'bia@acme.com.br',
    }),
    phone: invitationSchema.shape.phone.unwrap().optional().meta({
      description: 'E.164 number of the first owner',
      example: '+5511998877665',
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

export const createOrganizationBody = z
  .object({
    ...inviteFirstOwnerBody.shape,
    name: organizationSchema.shape.name.meta({
      description: 'Name its members see',
      example: 'Acme Viagens',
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

export const createdOrganizationItem = platformOrganizationItem
  .extend({
// turystack:if invite_link
    invitation: issuedInvitationItem,
// turystack:else
    invitation: invitationItem,
// turystack:end
  })
  .meta({
    id: 'CreatedOrganization',
  })

export const organizationInvitationPathParameters =
  organizationPathParameters.extend(invitationPathParameters.shape)

// turystack:end
const ALLOWED = {
  allowed: true,
  reason: null,
}

const NOT_SUSPENDED = {
  allowed: false,
  reason: 'iam.organization_not_suspended',
}

const ACTIVE = {
  reinstate: NOT_SUSPENDED,
  suspend: ALLOWED,
}

const SUSPENDED = {
  reinstate: ALLOWED,
  suspend: {
    allowed: false,
    reason: 'iam.organization_already_suspended',
  },
}

const PLATFORM_ORGANIZATIONS = [
  {
    ...acmeOrganization(),
    can: ACTIVE,
    kind: 'customer' as const,
  },
  {
    can: {
      reinstate: NOT_SUSPENDED,
      suspend: {
        allowed: false,
        reason: 'iam.platform_always_active',
      },
    },
    created_at: new Date('2026-08-01T00:00:00.000Z'),
    kind: 'platform' as const,
    name: 'Platform',
    organization_id: 'org_00UTbS2qH02dwHTRTFRxWM8e',
    slug: 'platform',
    status: 'active' as const,
// turystack:if workspaces
    workspace_mode: 'multi' as const,
// turystack:end
  },
]

function customerOf(organizationId: string | undefined) {
  return {
    ...acmeOrganization(),
    kind: 'customer' as const,
    ...(organizationId !== undefined && {
      organization_id: organizationId,
    }),
  }
}

const ORGANIZATION_NOT_FOUND = iamExceptions.organizationNotFound
// turystack:if company_invite_only

const OWNER_ROLE = {
  key: 'owner',
  name: 'Owner',
  role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
}

const INVITATION_OPEN = {
  resend: ALLOWED,
  revoke: ALLOWED,
}

const INVITATION_CLOSED = {
  allowed: false,
  reason: 'iam.invitation_closed',
}

type FirstOwner = z.output<typeof inviteFirstOwnerBody>

// turystack:if invite_link
function invitationOf(owner: FirstOwner): z.input<typeof issuedInvitationItem> {
// turystack:else
function invitationOf(owner: FirstOwner): z.input<typeof invitationItem> {
// turystack:end
  return {
    can: INVITATION_OPEN,
    created_at: new Date('2026-09-07T09:41:33.000Z'),
// turystack:if invite_to_email && !invite_to_phone
    email: owner.email,
// turystack:end
// turystack:if invite_to_email && invite_to_phone
    email: owner.email ?? null,
// turystack:end
    expires_at: new Date('2026-09-14T09:41:33.000Z'),
    invitation_id: 'ivt_00UTbTXM202yitWDEXlNBKTo',
// turystack:if invite_link
    link: 'https://auth.acme.com.br/invitation?token=k3Jf9xQ2',
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
    phone: owner.phone,
// turystack:end
// turystack:if invite_to_phone && invite_to_email
    phone: owner.phone ?? null,
// turystack:end
    role: OWNER_ROLE,
    status: 'pending',
  }
}

const FIRST_OWNER: FirstOwner = {
// turystack:if invite_to_email
  email: 'bia@acme.com.br',
// turystack:else
  phone: '+5511998877665',
// turystack:end
}

const INVITED = invitationOf(FIRST_OWNER)

const INVALID_CONTACT = failure(
  400,
  'validation.invalid_payload',
// turystack:if invite_to_phone
  'Informe um contato válido.',
// turystack:else
  'Informe um e-mail válido.',
// turystack:end
)
// turystack:end

export const organizationBackofficeRoutes = [
  defineRoute({
    audience: 'backoffice',
    description: 'Lists the organizations, newest first.',
    exceptions: [],
    kind: 'list',
    method: 'GET',
    mocks: {
      default: {
        data: PLATFORM_ORGANIZATIONS,
        meta: {
          limit: 20,
          mode: 'page',
          page: 1,
          total_items: PLATFORM_ORGANIZATIONS.length,
          total_pages: 1,
        },
      },
    },
    operationId: 'listOrganizations',
    path: 'organizations',
    query: platformOrganizationListQuery,
    response: platformOrganizationListResponse,
    summary: 'List Organizations',
    tag: 'Organization',
    unreachable: {
      empty: 'The platform organization is always listed.',
    },
  }),
// turystack:if company_invite_only
  defineRoute({
    audience: 'backoffice',
    body: createOrganizationBody,
    description: 'Creates an organization and invites its first owner.',
    exceptions: [
      iamExceptions.slugTaken,
    ],
    kind: 'create',
    method: 'POST',
    mocks: {
      default: ({
        body,
      }: MockContext<z.output<typeof createOrganizationBody>>) => ({
        ...acmeOrganization(),
        can: ACTIVE,
        invitation: invitationOf(body),
        kind: 'customer' as const,
        name: body.name,
      }),
      error: INVALID_CONTACT,
    },
    operationId: 'createOrganization',
    path: 'organizations',
    response: createdOrganizationItem,
    status: 201,
    summary: 'Create Organization',
    tag: 'Organization',
  }),
// turystack:end
  defineRoute({
    audience: 'backoffice',
    description: 'One organization.',
    exceptions: [
      iamExceptions.organizationNotFound,
    ],
    method: 'GET',
    mocks: {
      error: ORGANIZATION_NOT_FOUND,
    },
    operationId: 'getOrganization',
    path: 'organizations/{organization_id}',
    pathParameters: organizationPathParameters,
    response: platformOrganizationItem,
    summary: 'Get Organization',
    tag: 'Organization',
  }),
  defineRoute({
    audience: 'backoffice',
    description: 'Lists the members, with the role each holds.',
    exceptions: [
      iamExceptions.organizationNotFound,
    ],
    method: 'GET',
    mocks: {
      default: {
        data: [],
        meta: {
          limit: 20,
          mode: 'page',
          page: 1,
          total_items: 0,
          total_pages: 0,
        },
      },
      error: ORGANIZATION_NOT_FOUND,
    },
    operationId: 'listOrganizationMembers',
    path: 'organizations/{organization_id}/members',
    pathParameters: organizationPathParameters,
    query: memberListQuery,
    response: organizationMemberListResponse,
    summary: 'List Organization Members',
    tag: 'Organization',
  }),
// turystack:if company_invite_only
  defineRoute({
    audience: 'backoffice',
    description: 'Lists the invitations, newest first.',
    exceptions: [
      iamExceptions.organizationNotFound,
      iamExceptions.organizationOutsideClient,
    ],
    kind: 'list',
    method: 'GET',
    mocks: {
      default: page([
        INVITED,
      ]),
      empty: page([]),
      error: ORGANIZATION_NOT_FOUND,
    },
    operationId: 'listOrganizationInvitations',
    path: 'organizations/{organization_id}/invitations',
    pathParameters: organizationPathParameters,
    query: invitationListQuery,
    response: invitationListResponse,
    summary: 'List Organization Invitations',
    tag: 'Organization',
  }),
  defineRoute({
    audience: 'backoffice',
    description: 'One invitation, with what can be done with it now.',
    exceptions: [
      iamExceptions.invitationNotFound,
      iamExceptions.organizationNotFound,
      iamExceptions.organizationOutsideClient,
    ],
    method: 'GET',
    mocks: {
      blocked: ({ pathParameters }: MockContext<unknown>) => ({
        ...INVITED,
        can: {
          resend: INVITATION_CLOSED,
          revoke: INVITATION_CLOSED,
        },
        invitation_id: pathParameters.invitation_id ?? INVITED.invitation_id,
        status: 'accepted' as const,
      }),
      default: ({ pathParameters }: MockContext<unknown>) => ({
        ...INVITED,
        invitation_id: pathParameters.invitation_id ?? INVITED.invitation_id,
      }),
      error: iamExceptions.invitationNotFound,
    },
    operationId: 'getOrganizationInvitation',
    path: 'organizations/{organization_id}/invitations/{invitation_id}',
    pathParameters: organizationInvitationPathParameters,
    response: invitationItem,
    summary: 'Get Organization Invitation',
    tag: 'Organization',
  }),
  defineRoute({
    audience: 'backoffice',
    body: inviteFirstOwnerBody,
    description: 'Invites the first owner of an organization nobody joined.',
    exceptions: [
      iamExceptions.organizationNotFound,
      iamExceptions.organizationOutsideClient,
      iamExceptions.organizationHasOwner,
      iamExceptions.invitationPending,
    ],
    kind: 'create',
    method: 'POST',
    mocks: {
      default: ({ body }: MockContext<FirstOwner>) => invitationOf(body),
      denied: iamExceptions.organizationHasOwner,
      error: INVALID_CONTACT,
      pending: iamExceptions.invitationPending,
    },
    operationId: 'inviteFirstOwner',
    path: 'organizations/{organization_id}/invitations',
    pathParameters: organizationPathParameters,
// turystack:if invite_link
    response: issuedInvitationItem,
// turystack:else
    response: invitationItem,
// turystack:end
    status: 201,
    summary: 'Invite First Owner',
    tag: 'Organization',
  }),
  defineRoute({
    audience: 'backoffice',
    body: emptyBody,
    can: 'guarded',
    description: 'Resends the first owner’s invitation with a new link and deadline.',
    exceptions: [
      iamExceptions.invitationClosed,
      iamExceptions.invitationNotFound,
      iamExceptions.invitationPending,
      iamExceptions.organizationHasOwner,
      iamExceptions.organizationNotFound,
      iamExceptions.organizationOutsideClient,
    ],
    impact: 'none',
    method: 'POST',
    mocks: {
      default: ({ pathParameters }: MockContext<unknown>) => ({
        ...INVITED,
        invitation_id: pathParameters.invitation_id ?? INVITED.invitation_id,
      }),
      denied: iamExceptions.invitationClosed,
      error: iamExceptions.invitationNotFound,
      pending: iamExceptions.invitationPending,
    },
    operationId: 'resendOrganizationInvitation',
    path: 'organizations/{organization_id}/invitations/{invitation_id}:resend',
    pathParameters: organizationInvitationPathParameters,
// turystack:if invite_link
    response: issuedInvitationItem,
// turystack:else
    response: invitationItem,
// turystack:end
    status: 200,
    summary: 'Resend Organization Invitation',
    tag: 'Organization',
  }),
  defineRoute({
    audience: 'backoffice',
    body: emptyBody,
    can: 'guarded',
    description: 'Revokes a pending invitation.',
    exceptions: [
      iamExceptions.invitationClosed,
      iamExceptions.invitationNotFound,
      iamExceptions.organizationNotFound,
      iamExceptions.organizationOutsideClient,
    ],
    impact: 'none',
    method: 'POST',
    mocks: {
      default: ({ pathParameters }: MockContext<unknown>) => ({
        ...INVITED,
        can: {
          resend: INVITATION_CLOSED,
          revoke: INVITATION_CLOSED,
        },
        invitation_id: pathParameters.invitation_id ?? INVITED.invitation_id,
        status: 'revoked' as const,
      }),
      denied: iamExceptions.invitationClosed,
      error: iamExceptions.invitationNotFound,
    },
    operationId: 'revokeOrganizationInvitation',
    path: 'organizations/{organization_id}/invitations/{invitation_id}:revoke',
    pathParameters: organizationInvitationPathParameters,
    response: invitationItem,
    status: 200,
    summary: 'Revoke Organization Invitation',
    tag: 'Organization',
  }),
// turystack:end
  defineRoute({
    audience: 'backoffice',
    description: 'Gets what an action on the organization reaches.',
    exceptions: [
      iamExceptions.organizationNotFound,
    ],
    method: 'GET',
    mocks: {
      blocked: {
        action: 'suspend',
        blocking: [
          {
            code: 'iam.organization_already_suspended',
            count: 1,
          },
        ],
        impacted: [],
        notice: null,
        reversible: true,
      },
      default: {
        action: 'suspend',
        blocking: [],
        impacted: [
          {
            count: 1,
            kind: 'membership',
            sample: [
              {
                id: 'mbr_00UTbSh8c02zGukyWpYAXf5E',
                label: 'Caio Lima',
              },
            ],
          },
        ],
        notice: null,
        reversible: true,
      },
      error: ORGANIZATION_NOT_FOUND,
    },
    operationId: 'getOrganizationImpact',
    path: 'organizations/{organization_id}/impact',
    pathParameters: organizationPathParameters,
    query: organizationImpactQuery,
    response: organizationImpactResponse,
    summary: 'Get Organization Impact',
    tag: 'Organization',
    unreachable: {
      irreversible:
        'A suspension is always undone: reinstating the organization gives everyone their access back.',
      notice:
        'The operator acts from the platform, which is never suspended, so the action never reaches who asks.',
    },
  }),
  defineRoute({
    audience: 'backoffice',
    body: emptyBody,
    can: 'guarded',
    description: 'Closes the organization to everyone in it.',
    exceptions: [
      iamExceptions.organizationAlreadySuspended,
      iamExceptions.platformAlwaysActive,
      iamExceptions.organizationNotFound,
    ],
    impact: 'read',
    method: 'POST',
    mocks: {
      default: ({ pathParameters }: MockContext<unknown>) => ({
        ...customerOf(pathParameters.organization_id),
        can: SUSPENDED,
        status: 'suspended' as const,
      }),
      denied: iamExceptions.organizationAlreadySuspended,
      error: ORGANIZATION_NOT_FOUND,
    },
    operationId: 'suspendOrganization',
    path: 'organizations/{organization_id}:suspend',
    pathParameters: organizationPathParameters,
    response: platformOrganizationItem,
    status: 200,
    summary: 'Suspend Organization',
    tag: 'Organization',
  }),
  defineRoute({
    audience: 'backoffice',
    body: emptyBody,
    can: 'guarded',
    description: 'Opens a suspended organization again.',
    exceptions: [
      iamExceptions.organizationNotSuspended,
      iamExceptions.organizationNotFound,
    ],
    impact: 'none',
    method: 'POST',
    mocks: {
      default: ({ pathParameters }: MockContext<unknown>) => ({
        ...customerOf(pathParameters.organization_id),
        can: ACTIVE,
        status: 'active' as const,
      }),
      denied: iamExceptions.organizationNotSuspended,
      error: ORGANIZATION_NOT_FOUND,
    },
    operationId: 'reinstateOrganization',
    path: 'organizations/{organization_id}:reinstate',
    pathParameters: organizationPathParameters,
    response: platformOrganizationItem,
    status: 200,
    summary: 'Reinstate Organization',
    tag: 'Organization',
  }),
]

// turystack:if company_invite_only
export type CreatedOrganizationItem = z.infer<typeof createdOrganizationItem>
export type CreateOrganizationBody = z.infer<typeof createOrganizationBody>
export type InviteFirstOwnerBody = z.infer<typeof inviteFirstOwnerBody>
// turystack:end
export type OrganizationImpactResponse = z.infer<
  typeof organizationImpactResponse
>
export type OrganizationMemberListResponse = z.infer<
  typeof organizationMemberListResponse
>
export type PlatformOrganizationItem = z.infer<typeof platformOrganizationItem>
export type PlatformOrganizationListResponse = z.infer<
  typeof platformOrganizationListResponse
>
