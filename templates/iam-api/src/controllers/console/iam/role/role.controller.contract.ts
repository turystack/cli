import { iamExceptions } from '__SCOPE__/iam'
import { z } from 'zod'

import { CanSchema } from '@turystack/fields'
import {
  defineRoute,
  failure,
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

import {
// turystack:if content_inputs
  mockRoleTexts,
// turystack:end
  permissionKeySchema,
// turystack:if content_inputs
  referenceOfRoleTexts,
  roleTextsSchema,
// turystack:end
// turystack:if !localized_content
  SHIPPED_ROLE_KEYS,
// turystack:end
} from '__SCOPE__/iam'
import { heldKeys } from '@/controllers/console/iam/profile/profile.controller.contract.js'
import { roleSchema } from '__SCOPE__/iam'

export const roleItem = roleSchema
  .pick({
    role_id: true,
    kind: true,
    key: true,
    name: true,
    description: true,
  })
  .extend({
    permissions: z.array(z.string()).meta({
      description: 'Keys the role grants',
      example: [
        'console:member.read',
      ],
    }),
    can: CanSchema([
      'delete',
      'update',
    ]),
  })
  .meta({
    id: 'Role',
  })

// turystack:if localized_content
export const roleDetail = roleItem
  .extend({
// turystack:if content_translation
    reference: roleSchema
      .pick({
        description: true,
        name: true,
      })
      .meta({
        description: 'The words as they were written, which an edit opens on',
      }),
// turystack:end
// turystack:if content_inputs
    texts: roleTextsSchema.pick({
      description: true,
      name: true,
    }).meta({
      description: 'The words in every language, which an edit opens on',
    }),
// turystack:end
  })
  .meta({
    id: 'RoleDetail',
  })

// turystack:end
export const roleListQuery = QuerySchema({
  kind: ListSchema([
    'environment',
    'organization',
  ]),
  pagination: PaginationSchema({
    maxLimit: 50,
  }),
  search: SearchSchema({
    fields: [
      'name',
    ],
  }),
// turystack:if !localized_content
  search_key: ListSchema(SHIPPED_ROLE_KEYS),
// turystack:end
  sort: SortSchema(
    [
      'name',
      'created_at',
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

export const roleListResponse = PaginatedResponseSchema(roleItem)

export const rolePathParameters = roleSchema.pick({
  role_id: true,
})

// turystack:if content_inputs
export const createRoleBody = z
  .object({
    texts: roleTextsSchema,
  })
// turystack:else
export const createRoleBody = roleSchema
  .pick({
    description: true,
    name: true,
  })
  .partial({
    description: true,
  })
// turystack:end
  .extend({
    permissions: z
      .array(
        permissionKeySchema.meta({
          description: 'A console: key',
          example: 'console:member.read',
        }),
      )
      .meta({
        description: 'Keys the role grants',
        example: [
          'console:member.read',
        ],
      }),
  })
  .strict()

export const updateRoleBody = createRoleBody.partial().strict()

type Role = z.input<typeof roleItem>
// turystack:if localized_content
type RoleDetailMock = z.input<typeof roleDetail>
// turystack:end

const SHIPPED = {
  delete: {
    allowed: false,
    reason: 'iam.role_not_editable',
  },
  update: {
    allowed: false,
    reason: 'iam.role_not_editable',
  },
}

const OWN = {
  delete: {
    allowed: true,
    reason: null,
  },
  update: {
    allowed: true,
    reason: null,
  },
}

const consoleKeys = heldKeys('console')

const ROLES: Role[] = [
  {
    can: SHIPPED,
    description: 'Full access to the organization, including its members.',
    key: 'owner',
    kind: 'environment',
    name: 'Proprietária',
    permissions: consoleKeys,
    role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
  },
  {
    can: SHIPPED,
    description:
// turystack:if workspaces
      'Reads the organization and its workspaces, and keeps their own account.',
// turystack:else
      'Reads the organization, and keeps their own account.',
// turystack:end
    key: 'member',
    kind: 'environment',
    name: 'Membro',
    permissions: consoleKeys.filter((key) => {
      const readsOnly = key.endsWith('.read')
// turystack:if notice_preference
      const ownAccount = /^console:(?:notification|notification_preference|profile|session)\./u.test(key)
// turystack:else
      const ownAccount = /^console:(?:profile|session)\./u.test(key)
// turystack:end

      return (
        readsOnly ||
        ownAccount ||
// turystack:if open_sign_up
        key === 'console:organization.create' ||
// turystack:end
        key === 'console:organization.list'
      )
    }),
    role_id: 'rol_00UTbRpot02sfVDyugrZeHey',
  },
  {
    can: OWN,
    description: 'Answers customers and reads the bookings.',
    key: 'atendimento',
    kind: 'organization',
    name: 'Atendimento',
    permissions: [
      'console:member.read',
    ],
    role_id: 'rol_00UTbRs5p02uEFy1uVYxgJBg',
  },
]

function roleOf(id: string | undefined): Role {
  return ROLES.find((role) => role.role_id === id) ?? (ROLES.at(-1) as Role)
}
// turystack:if content_translation

function detailOf(role: Role): RoleDetailMock {
  return {
    ...role,
    reference: {
      description: role.description,
      name: role.name,
    },
  }
}
// turystack:end
// turystack:if content_inputs

function detailOf(role: Role, texts = mockRoleTexts(roleItem.parse(role))): RoleDetailMock {
  return {
    ...role,
    texts,
  }
}
// turystack:end

const NOT_FOUND = iamExceptions.roleUnavailable

const NOT_EDITABLE = iamExceptions.roleNotEditable

export const roleConsoleRoutes = [
  defineRoute({
    audience: 'console',
    description: 'Lists the roles a member may hold.',
    exceptions: [],
    kind: 'list',
    method: 'GET',
    mocks: {
      default: {
        data: ROLES,
        meta: {
          limit: 20,
          mode: 'page' as const,
          page: 1,
          total_items: ROLES.length,
          total_pages: 1,
        },
      },
    },
    operationId: 'listRoles',
    path: 'roles',
    query: roleListQuery,
    response: roleListResponse,
    summary: 'List Roles',
    tag: 'Role',
    unreachable: {
      empty: 'The roles the product ships are always listed.',
    },
  }),
  defineRoute({
    audience: 'console',
    body: createRoleBody,
    description: 'Creates a role with console keys.',
    exceptions: [
      iamExceptions.roleAlreadyExists,
      iamExceptions.permissionNotGrantable,
    ],
    method: 'POST',
    mocks: {
      conflict: iamExceptions.roleAlreadyExists,
      default: ({
        body,
      }: MockContext<z.output<typeof createRoleBody>>) => {
        const role: Role = {
          can: OWN,
// turystack:if content_inputs
          ...referenceOfRoleTexts(body.texts),
// turystack:else
          description: body.description ?? null,
// turystack:end
          key: 'novo-papel',
          kind: 'organization',
// turystack:if !content_inputs
          name: body.name,
// turystack:end
          permissions: body.permissions,
          role_id: 'rol_00UTbRuID02vn3d3i0QcJpuS',
        }

// turystack:if content_translation
        return detailOf(role)
// turystack:end
// turystack:if content_inputs
        return detailOf(role, body.texts)
// turystack:end
// turystack:if !localized_content
        return role
// turystack:end
      },
      denied: failure(
        403,
        'access.forbidden',
        'Você não tem permissão para escrever papéis.',
      ),
      error: failure(
        400,
        'validation.invalid_payload',
        'Uma das permissões não existe no catálogo.',
      ),
    },
    operationId: 'createRole',
    path: 'roles',
// turystack:if localized_content
    response: roleDetail,
// turystack:else
    response: roleItem,
// turystack:end
    status: 201,
    summary: 'Create Role',
    tag: 'Role',
  }),
  defineRoute({
    audience: 'console',
    description: 'One role, with the keys it grants.',
    exceptions: [
      iamExceptions.roleUnavailable,
    ],
    method: 'GET',
    mocks: {
// turystack:if localized_content
      blocked: detailOf(ROLES[0] as Role),
      default: ({ pathParameters }: MockContext<unknown>) =>
        detailOf(roleOf(pathParameters.role_id)),
// turystack:else
      blocked: ROLES[0] as Role,
      default: ({ pathParameters }: MockContext<unknown>) =>
        roleOf(pathParameters.role_id),
// turystack:end
      error: NOT_FOUND,
    },
    operationId: 'getRole',
    path: 'roles/{role_id}',
    pathParameters: rolePathParameters,
// turystack:if localized_content
    response: roleDetail,
// turystack:else
    response: roleItem,
// turystack:end
    summary: 'Get Role',
    tag: 'Role',
  }),
  defineRoute({
    audience: 'console',
    body: updateRoleBody,
    description: 'Updates a role.',
    exceptions: [
      iamExceptions.roleNotEditable,
      iamExceptions.roleUnavailable,
    ],
    method: 'PATCH',
    mocks: {
// turystack:if content_translation
      default: ({
        body,
        pathParameters,
      }: MockContext<z.output<typeof updateRoleBody>>) =>
        detailOf({
          ...roleOf(pathParameters.role_id),
          ...body,
        }),
// turystack:end
// turystack:if content_inputs
      default: ({
        body: { texts, ...changes },
        pathParameters,
      }: MockContext<z.output<typeof updateRoleBody>>) =>
        detailOf(
          {
            ...roleOf(pathParameters.role_id),
            ...changes,
            ...(texts && referenceOfRoleTexts(texts)),
          },
          texts,
        ),
// turystack:end
// turystack:if !localized_content
      default: ({
        body,
        pathParameters,
      }: MockContext<z.output<typeof updateRoleBody>>) => ({
        ...roleOf(pathParameters.role_id),
        ...body,
      }),
// turystack:end
      denied: NOT_EDITABLE,
      error: NOT_FOUND,
    },
    operationId: 'updateRole',
    path: 'roles/{role_id}',
    pathParameters: rolePathParameters,
// turystack:if localized_content
    response: roleDetail,
// turystack:else
    response: roleItem,
// turystack:end
    summary: 'Update Role',
    tag: 'Role',
  }),
  defineRoute({
    audience: 'console',
    can: 'guarded',
    description: 'Deletes a role nobody holds or is offered.',
    exceptions: [
      iamExceptions.roleInUse,
      iamExceptions.roleUnavailable,
    ],
    impact: 'none',
    method: 'DELETE',
    mocks: {
      denied: iamExceptions.roleInUse,
      error: NOT_FOUND,
    },
    operationId: 'deleteRole',
    path: 'roles/{role_id}',
    pathParameters: rolePathParameters,
    summary: 'Delete Role',
    tag: 'Role',
  }),
]

export type CreateRoleBody = z.infer<typeof createRoleBody>
// turystack:if localized_content
export type RoleDetail = z.infer<typeof roleDetail>
// turystack:else
export type RoleItem = z.infer<typeof roleItem>
// turystack:end
export type RoleListResponse = z.infer<typeof roleListResponse>
export type UpdateRoleBody = z.infer<typeof updateRoleBody>
