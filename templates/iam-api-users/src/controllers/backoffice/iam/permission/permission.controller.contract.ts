import type { z } from 'zod'

import { defineRoute } from '@turystack/nestjs-server/contract'
import {
  PaginatedResponseSchema,
  PaginationSchema,
  QuerySchema,
  SearchSchema,
  SortSchema,
} from '@turystack/query-dsl'

import {
  ALWAYS_GRANTED_KEYS,
  PERMISSION_CATALOGUE_SIZE,
  PERMISSIONS,
  permissionEntrySchema,
  permissionSchema,
} from '__SCOPE__/iam'

export const permissionListQuery = QuerySchema({
  pagination: PaginationSchema({
    defaultLimit: PERMISSION_CATALOGUE_SIZE,
    maxLimit: PERMISSION_CATALOGUE_SIZE,
  }),
  search: SearchSchema({
    fields: [
      'key',
      'description',
    ],
  }),
  sort: SortSchema(
    [
      'key',
    ],
    {
      default: [
        {
          direction: 'asc',
          field: 'key',
        },
      ],
    },
  ),
})

export const permissionListResponse = PaginatedResponseSchema(
  permissionSchema
    .pick({
      key: true,
      audience: true,
      description: true,
    })
    .extend({
      group: permissionEntrySchema.shape.group,
      is_always_granted: permissionEntrySchema.shape.is_always_granted,
      title: permissionEntrySchema.shape.title,
    }),
)

const CATALOGUE = PERMISSIONS.filter(
    (permission) =>
      permission.audience === 'backoffice' ||
      permission.audience === 'customer',
  ).map((permission) => ({
    audience: permission.audience,
    description: permission.description,
    group: permission.group,
    is_always_granted: ALWAYS_GRANTED_KEYS.has(permission.key),
    key: permission.key,
    title: permission.title,
  }))

export const permissionBackofficeRoutes = [
  defineRoute({
    audience: 'backoffice',
    description: 'Lists the keys a role may grant.',
    exceptions: [],
    kind: 'list',
    method: 'GET',
    mocks: {
      default: {
        data: CATALOGUE,
        meta: {
          limit: PERMISSION_CATALOGUE_SIZE,
          mode: 'page' as const,
          page: 1,
          total_items: CATALOGUE.length,
          total_pages: 1,
        },
      },
    },
    operationId: 'listPermissions',
    path: 'permissions',
    query: permissionListQuery,
    response: permissionListResponse,
    summary: 'List Permissions',
    tag: 'Permission',
    unreachable: {
      empty: 'The catalogue always holds the profile keys.',
    },
  }),
]

export type PermissionListResponse = z.infer<typeof permissionListResponse>
