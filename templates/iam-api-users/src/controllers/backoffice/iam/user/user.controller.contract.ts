import { iamExceptions } from '__SCOPE__/iam'
import { z } from 'zod'

// turystack:if customer_by_team
import { defineRoute, type MockContext } from '@turystack/nestjs-server/contract'
// turystack:else
import { defineRoute } from '@turystack/nestjs-server/contract'
// turystack:end
import {
// turystack:if email
  BooleanSchema,
// turystack:end
  ListSchema,
  PaginatedResponseSchema,
  PaginationSchema,
  QuerySchema,
  SearchSchema,
  SortSchema,
} from '@turystack/query-dsl'

import { roleSchema } from '__SCOPE__/iam'
import { userRoleSchema } from '__SCOPE__/iam'
import { userSchema } from '__SCOPE__/iam'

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
    roles: z
      .array(
        roleSchema
          .pick({
            role_id: true,
            key: true,
            name: true,
          })
          .extend({
            audience: userRoleSchema.shape.audience,
          }),
      )
      .meta({
        description: 'Roles held, as a customer and as a team member',
      }),
  })
  .meta({
    id: 'PlatformUserListItem',
  })

export const platformUserListQuery = QuerySchema({
  audience: ListSchema([
    'customer',
    'platform',
  ]),
// turystack:if email
  email_verified: BooleanSchema,
// turystack:end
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

// turystack:if customer_by_team
// The contacts every account has; the person proves each one later.
export const createUserBody = userSchema
  .pick({
// turystack:if email_required
    email: true,
// turystack:end
    name: true,
// turystack:if phone_required
    phone: true,
// turystack:end
  })
  .strict()

// turystack:end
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

const CUSTOMER_ROLE = {
  audience: 'customer' as const,
  key: 'customer',
  name: 'Customer',
  role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
}

export const userBackofficeRoutes = [
  defineRoute({
    audience: 'backoffice',
    description: 'Lists the people, each with the roles they hold.',
    exceptions: [],
    kind: 'list',
    method: 'GET',
    mocks: {
      default: {
        data: [
          {
            ...ANA,
            roles: [
              CUSTOMER_ROLE,
            ],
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
// turystack:if customer_by_team
  defineRoute({
    audience: 'backoffice',
    body: createUserBody,
    description: 'Opens a customer account, which the person claims by proving the contact.',
    exceptions: [
// turystack:if email_required
      iamExceptions.emailTaken,
// turystack:end
// turystack:if phone_required
      iamExceptions.phoneTaken,
// turystack:end
    ],
    kind: 'create',
    method: 'POST',
    mocks: {
      default: ({
        body,
      }: MockContext<z.output<typeof createUserBody>>) => ({
        ...ANA,
        ...body,
        created_at: new Date('2026-09-07T09:41:33.000Z'),
// turystack:if email
        email_verified: false,
// turystack:end
        last_signed_in_at: null,
// turystack:if phone
        phone_verified: false,
// turystack:end
        user_id: 'usr_00UTbXp4R02wcNJ7q1TzKd3M',
      }),
// turystack:if email_required
      error: iamExceptions.emailTaken,
// turystack:end
// turystack:if phone_required && !email_required
      error: iamExceptions.phoneTaken,
// turystack:end
// turystack:if email_required && phone_required
      phoneTaken: iamExceptions.phoneTaken,
// turystack:end
    },
    operationId: 'createUser',
    path: 'users',
    response: platformUserItem,
    status: 201,
    summary: 'Register Customer',
    tag: 'User',
  }),
// turystack:end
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
]

// turystack:if customer_by_team
export type CreateUserBody = z.infer<typeof createUserBody>
// turystack:end
export type PlatformUserItem = z.infer<typeof platformUserItem>
export type PlatformUserListItem = z.infer<typeof platformUserListItem>
export type PlatformUserListResponse = z.infer<typeof platformUserListResponse>
