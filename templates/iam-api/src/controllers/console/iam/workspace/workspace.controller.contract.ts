// turystack:file-if workspaces
import { iamExceptions } from '__SCOPE__/iam'
import { z } from 'zod'

import { ActionImpactSchema, CanSchema } from '@turystack/fields'
import {
  defineRoute,
  failure,
  type MockContext,
} from '@turystack/nestjs-server/contract'
import {
  PaginatedResponseSchema,
  PaginationSchema,
  QuerySchema,
  SortSchema,
} from '@turystack/query-dsl'

import {
  workspaceInputSchema,
  workspaceSchema,
} from '__SCOPE__/iam'

export const workspaceImpactResponse = ActionImpactSchema()

export const workspaceItem = workspaceSchema
  .pick({
    workspace_id: true,
    name: true,
    slug: true,
    is_default: true,
  })
  .extend({
    can: CanSchema([
      'delete',
    ]),
  })
  .meta({
    id: 'Workspace',
  })

export const workspaceListQuery = QuerySchema({
  pagination: PaginationSchema({
    maxLimit: 50,
  }),
  sort: SortSchema(
    [
      'name',
      'created_at',
    ],
    {
      default: [
        {
          direction: 'asc',
          field: 'name',
        },
      ],
    },
  ),
})

export const workspaceListResponse = PaginatedResponseSchema(workspaceItem)

export const workspacePathParameters = workspaceSchema.pick({
  workspace_id: true,
})

export const workspaceImpactQuery = z.object({
  action: z
    .enum([
      'delete',
    ])
    .meta({
      description: 'Action whose radius is read',
      example: 'delete',
    }),
})

export const createWorkspaceBody = workspaceInputSchema.strict()

export const renameWorkspaceBody = workspaceInputSchema.strict()

type Workspace = z.input<typeof workspaceItem>

const DELETABLE = {
  delete: {
    allowed: true,
    reason: null,
  },
}

const WORKSPACES: Workspace[] = [
  {
    can: {
      delete: {
        allowed: false,
        reason: 'iam.default_workspace',
      },
    },
    is_default: true,
    name: 'Operações',
    slug: 'operacoes',
    workspace_id: 'wks_00UTbSSHa02u9JdR1lZSjsKO',
  },
  {
    can: DELETABLE,
    is_default: false,
    name: 'Financeiro',
    slug: 'financeiro',
    workspace_id: 'wks_00UTbSUAG02x9PFtylfv9KaG',
  },
]

function workspaceOf(id: string | undefined): Workspace {
  return (
    WORKSPACES.find((workspace) => workspace.workspace_id === id) ??
    (WORKSPACES.at(-1) as Workspace)
  )
}

const NOT_FOUND = iamExceptions.workspaceNotFound

export const workspaceConsoleRoutes = [
  defineRoute({
    audience: 'console',
    description: 'Lists the workspaces.',
    exceptions: [],
    kind: 'list',
    method: 'GET',
    mocks: {
      default: {
        data: WORKSPACES,
        meta: {
          limit: 20,
          mode: 'page' as const,
          page: 1,
          total_items: WORKSPACES.length,
          total_pages: 1,
        },
      },
    },
    operationId: 'listWorkspaces',
    path: 'workspaces',
    query: workspaceListQuery,
    response: workspaceListResponse,
    summary: 'List Workspaces',
    tag: 'Workspace',
    unreachable: {
      empty: 'The default workspace is always listed.',
    },
  }),
  defineRoute({
    audience: 'console',
    body: createWorkspaceBody,
    description: 'Creates a workspace.',
    exceptions: [
      iamExceptions.workspaceAlreadyExists,
      iamExceptions.singleWorkspaceOrganization,
    ],
    method: 'POST',
    mocks: {
      conflict: iamExceptions.workspaceAlreadyExists,
      default: ({
        body,
      }: MockContext<z.output<typeof createWorkspaceBody>>) => {
        const workspace: Workspace = {
          can: DELETABLE,
          is_default: false,
          name: body.name,
          slug: 'novo-espaco',
          workspace_id: 'wks_00UTbSWMn030Ax2uFZQ8JtLc',
        }

        return workspace
      },
      denied: iamExceptions.singleWorkspaceOrganization,
      error: failure(
        400,
        'validation.invalid_payload',
        'Dê um nome ao espaço de trabalho.',
      ),
    },
    operationId: 'createWorkspace',
    path: 'workspaces',
    response: workspaceItem,
    status: 201,
    summary: 'Create Workspace',
    tag: 'Workspace',
  }),
  defineRoute({
    audience: 'console',
    description: 'One workspace, with what can be done to it now.',
    exceptions: [
      iamExceptions.workspaceNotFound,
    ],
    method: 'GET',
    mocks: {
      blocked: WORKSPACES[0] as Workspace,
      default: ({ pathParameters }: MockContext<unknown>) =>
        workspaceOf(pathParameters.workspace_id),
      error: NOT_FOUND,
    },
    operationId: 'getWorkspace',
    path: 'workspaces/{workspace_id}',
    pathParameters: workspacePathParameters,
    response: workspaceItem,
    summary: 'Get Workspace',
    tag: 'Workspace',
  }),
  defineRoute({
    audience: 'console',
    body: renameWorkspaceBody,
    description: 'Renames a workspace.',
    exceptions: [
      iamExceptions.workspaceNotFound,
    ],
    kind: 'update',
    method: 'PATCH',
    mocks: {
      default: ({
        body,
        pathParameters,
      }: MockContext<z.output<typeof renameWorkspaceBody>>) => ({
        ...workspaceOf(pathParameters.workspace_id),
        name: body.name,
      }),
      error: NOT_FOUND,
    },
    operationId: 'updateWorkspace',
    path: 'workspaces/{workspace_id}',
    pathParameters: workspacePathParameters,
    response: workspaceItem,
    summary: 'Update Workspace',
    tag: 'Workspace',
  }),
  defineRoute({
    audience: 'console',
    description: 'Gets what an action on the workspace reaches.',
    method: 'GET',
    mocks: {
      blocked: {
        action: 'delete',
        blocking: [
          {
            code: 'iam.default_workspace',
            count: 1,
          },
        ],
        impacted: [],
        notice: null,
        reversible: false,
      },
      default: {
        action: 'delete',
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
        reversible: false,
      },
      irreversible: {
        action: 'delete',
        blocking: [],
        impacted: [],
        notice: null,
        reversible: false,
      },
      notice: {
        action: 'delete',
        blocking: [],
        impacted: [],
        notice: 'iam.leaves_current_workspace',
        reversible: false,
      },
    },
    operationId: 'getWorkspaceImpact',
    path: 'workspaces/{workspace_id}/impact',
    pathParameters: workspacePathParameters,
    query: workspaceImpactQuery,
    response: workspaceImpactResponse,
    summary: 'Get Workspace Impact',
    tag: 'Workspace',
  }),
  defineRoute({
    audience: 'console',
    can: 'guarded',
    description: 'Deletes a workspace.',
    exceptions: [
      iamExceptions.defaultWorkspace,
      iamExceptions.workspaceNotFound,
    ],
    impact: 'read',
    method: 'DELETE',
    mocks: {
      denied: iamExceptions.defaultWorkspace,
      error: NOT_FOUND,
    },
    operationId: 'deleteWorkspace',
    path: 'workspaces/{workspace_id}',
    pathParameters: workspacePathParameters,
    summary: 'Delete Workspace',
    tag: 'Workspace',
  }),
]

export type CreateWorkspaceBody = z.infer<typeof createWorkspaceBody>
export type RenameWorkspaceBody = z.infer<typeof renameWorkspaceBody>
export type WorkspaceImpactResponse = z.infer<typeof workspaceImpactResponse>
export type WorkspaceItem = z.infer<typeof workspaceItem>
export type WorkspaceListResponse = z.infer<typeof workspaceListResponse>
