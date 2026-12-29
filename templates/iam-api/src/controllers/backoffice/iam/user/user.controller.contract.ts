import { iamExceptions } from '__SCOPE__/iam'
import { z } from 'zod'

import { defineRoute } from '@turystack/nestjs-server/contract'
import {
// turystack:if email
  BooleanSchema,
// turystack:end
  IdsSchema,
  ListSchema,
  PaginatedResponseSchema,
  PaginationSchema,
  QuerySchema,
  SearchSchema,
  SortSchema,
} from '@turystack/query-dsl'

import { membershipSchema } from '__SCOPE__/iam'
import { organizationSchema } from '__SCOPE__/iam'
import { roleSchema } from '__SCOPE__/iam'
import { userSchema } from '__SCOPE__/iam'
// turystack:if workspaces
import { workspaceSchema } from '__SCOPE__/iam'
// turystack:end

export const platformUserItem = userSchema
  .pick({
    user_id: true,
    name: true,
// turystack:if email
    email: true,
// turystack:end
// turystack:if phone
    phone: true,
// turystack:end
    locale: true,
    last_signed_in_at: true,
    created_at: true,
  })
  .extend({
// turystack:if email
    email_verified: z.boolean().meta({
      description: 'Whether the address was verified',
      example: true,
    }),
// turystack:end
// turystack:if phone
    phone_verified: z.boolean().meta({
      description: 'Whether the phone was verified',
      example: false,
    }),
// turystack:end
  })
  .meta({
    id: 'PlatformUser',
  })

export const platformUserListItem = platformUserItem
  .extend({
    memberships: z
      .array(
        membershipSchema
          .pick({
            membership_id: true,
          })
          .extend({
            organization: organizationSchema.pick({
              organization_id: true,
              kind: true,
              name: true,
            }),
            role: roleSchema.pick({
              role_id: true,
              key: true,
              name: true,
            }),
          }),
      )
      .meta({
        description: 'Organizations, with the role in each',
      }),
  })
  .meta({
    id: 'PlatformUserListItem',
  })

export const platformUserListQuery = QuerySchema({
// turystack:if email
  email_verified: BooleanSchema,
// turystack:end
  organization_id: IdsSchema({
    prefix: 'org',
  }),
  organization_kind: ListSchema([
    'customer',
    'platform',
  ]),
  pagination: PaginationSchema({
    maxLimit: 50,
  }),
  search: SearchSchema({
    fields: [
      'name',
// turystack:if email_required
      'email',
// turystack:else
      'phone',
// turystack:end
    ],
  }),
  sort: SortSchema(
    [
      'created_at',
      'name',
// turystack:if email_required
      'email',
// turystack:else
      'phone',
// turystack:end
      'last_signed_in_at',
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
})

export const platformUserListResponse =
  PaginatedResponseSchema(platformUserListItem)

export const userPathParameters = userSchema.pick({
  user_id: true,
})

export const userMembershipListQuery = QuerySchema({
  pagination: PaginationSchema({
    maxLimit: 50,
  }),
  sort: SortSchema(
    [
      'created_at',
      'status',
    ],
    {
      default: [
        {
          direction: 'asc',
          field: 'created_at',
        },
      ],
    },
  ),
})

export const userMembershipListResponse = PaginatedResponseSchema(
  membershipSchema
    .pick({
      membership_id: true,
      status: true,
      created_at: true,
    })
    .extend({
      organization: organizationSchema.pick({
        organization_id: true,
        kind: true,
        name: true,
        slug: true,
      }),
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
    }),
)

const ANA = {
  created_at: new Date('2026-09-01T14:20:02.000Z'),
// turystack:if email
  email: 'ana@acme.com.br',
  email_verified: true,
// turystack:end
  last_signed_in_at: new Date('2026-09-07T09:41:33.000Z'),
  locale: 'pt-br',
  name: 'Ana Ribeiro',
// turystack:if phone
  phone: '+5511998877665',
// turystack:end
// turystack:if phone_proof
  phone_verified: true,
// turystack:end
// turystack:if phone && !phone_proof
  phone_verified: false,
// turystack:end
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

const USER_NOT_FOUND = iamExceptions.userNotFound

const OWNER_ROLE = {
  key: 'owner',
  name: 'Owner',
  role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
}

const ANA_ORGANIZATIONS = [
  {
    membership_id: 'mbr_00UTbSdqC02wF1qAH06PRpRo',
    organization: {
      kind: 'customer' as const,
      name: 'Acme Viagens',
      organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
    },
    role: OWNER_ROLE,
  },
  {
    membership_id: 'mbr_00UTbSdqC02wF1qAH06PRpRp',
    organization: {
      kind: 'customer' as const,
      name: 'Ribeiro Turismo',
      organization_id: 'org_00UTbS6uO030GzsnP45TGzmz',
    },
    role: OWNER_ROLE,
  },
  {
    membership_id: 'mbr_00UTbSdqC02wF1qAH06PRpRq',
    organization: {
      kind: 'customer' as const,
      name: 'Litoral Passeios',
      organization_id: 'org_00UTbS6uO030GzsnP45TGzn0',
    },
    role: OWNER_ROLE,
  },
]

export const userBackofficeRoutes = [
  defineRoute({
    audience: 'backoffice',
    description: 'Lists the people, each with their organizations.',
    exceptions: [],
    kind: 'list',
    method: 'GET',
    mocks: {
      default: {
        data: [
          {
            ...ANA,
            memberships: ANA_ORGANIZATIONS,
          },
        ],
        meta: {
          limit: 20,
          mode: 'page',
          page: 1,
          total_items: 1,
          total_pages: 1,
        },
      },
    },
    operationId: 'listUsers',
    path: 'users',
    query: platformUserListQuery,
    response: platformUserListResponse,
    summary: 'List Users',
    tag: 'User',
    unreachable: {
      empty: 'An operator of the platform is always listed.',
    },
  }),
  defineRoute({
    audience: 'backoffice',
    description: 'One person.',
    exceptions: [
      iamExceptions.userNotFound,
    ],
    method: 'GET',
    mocks: {
      default: ANA,
      error: USER_NOT_FOUND,
    },
    operationId: 'getUser',
    path: 'users/{user_id}',
    pathParameters: userPathParameters,
    response: platformUserItem,
    summary: 'Get User',
    tag: 'User',
  }),
  defineRoute({
    audience: 'backoffice',
    description: 'Lists the memberships, each with its role.',
    exceptions: [
      iamExceptions.userNotFound,
    ],
    method: 'GET',
    mocks: {
      default: {
        data: [
          {
            created_at: new Date('2026-08-12T10:00:00.000Z'),
            membership_id: 'mbr_00UTbSdqC02wF1qAH06PRpRo',
            organization: {
              kind: 'customer',
              name: 'Acme Viagens',
              organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
              slug: 'acme-viagens',
            },
            role: {
              key: 'owner',
              name: 'Owner',
              role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
            },
            status: 'active',
// turystack:if workspaces
            workspace: null,
// turystack:end
          },
        ],
        meta: {
          limit: 20,
          mode: 'page' as const,
          page: 1,
          total_items: 1,
          total_pages: 1,
        },
      },
      error: USER_NOT_FOUND,
    },
    operationId: 'listUserMemberships',
    path: 'users/{user_id}/memberships',
    pathParameters: userPathParameters,
    query: userMembershipListQuery,
    response: userMembershipListResponse,
    summary: 'List User Memberships',
    tag: 'User',
  }),
]

export type PlatformUserItem = z.infer<typeof platformUserItem>
export type PlatformUserListItem = z.infer<typeof platformUserListItem>
export type PlatformUserListResponse = z.infer<typeof platformUserListResponse>
export type UserMembershipListResponse = z.infer<
  typeof userMembershipListResponse
>
