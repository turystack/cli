import { iamExceptions } from '__SCOPE__/iam'
import { z } from 'zod'

import { ActionImpactSchema } from '@turystack/fields'
import {
  defineRoute,
// turystack:if open_sign_up
  failure,
// turystack:end
  type MockContext,
} from '@turystack/nestjs-server/contract'
import {
  PaginatedResponseSchema,
  PaginationSchema,
  QuerySchema,
  SearchSchema,
  SortSchema,
} from '@turystack/query-dsl'

import { ownOrganizationItem } from '@/controllers/console/iam/member/member.controller.contract.js'
import { organizationSchema } from '__SCOPE__/iam'

export const updateOrganizationBody = organizationSchema
  .pick({
    name: true,
    slug: true,
// turystack:if workspaces
    workspace_mode: true,
// turystack:end
  })
  .partial()
  .strict()

// turystack:if open_sign_up
export const createOrganizationBody = organizationSchema
  .pick({
    name: true,
  })
  .strict()

// turystack:end
export const ownOrganizationListQuery = QuerySchema({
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

export const ownOrganizationListResponse =
  PaginatedResponseSchema(ownOrganizationItem)

export const organizationImpactResponse = ActionImpactSchema()

export const organizationImpactQuery = z.object({
  action: z
    .enum([
      'delete',
    ])
    .meta({
      description: 'Action whose radius is read',
      example: 'delete',
    }),
})

// turystack:if open_sign_up
type OwnOrganization = (typeof OWN_ORGANIZATIONS)[number]
// turystack:end

const ORGANIZATION_NOT_FOUND = iamExceptions.organizationNotFound

export const organizationConsoleRoutes = [
  defineRoute({
    audience: 'console',
    description: 'The organization the session acts for, and its settings.',
    exceptions: [
      iamExceptions.organizationNotFound,
    ],
    kind: 'read',
    method: 'GET',
    mocks: {
      error: ORGANIZATION_NOT_FOUND,
    },
    operationId: 'getOrganization',
    path: 'organizations/{organization_id}',
    pathParameters: organizationPathParameters,
    response: organizationResponse,
    summary: 'Get Organization',
    tag: 'Organization',
  }),
  defineRoute({
    audience: 'console',
    body: updateOrganizationBody,
// turystack:if workspaces
    description: 'Updates the name, the slug or the workspace mode.',
    exceptions: [
      iamExceptions.singleWorkspaceOrganization,
      iamExceptions.slugTaken,
    ],
// turystack:else
    description: 'Updates the name or the slug.',
    exceptions: [
      iamExceptions.slugTaken,
    ],
// turystack:end
    kind: 'update',
    method: 'PATCH',
    mocks: {
      default: ({
        body,
      }: MockContext<z.output<typeof updateOrganizationBody>>) => ({
        ...acmeOrganization(),
        ...body,
      }),
// turystack:if workspaces
      error: iamExceptions.singleWorkspaceOrganization,
// turystack:else
      error: iamExceptions.slugTaken,
// turystack:end
    },
    operationId: 'updateOrganization',
    path: 'organizations/{organization_id}',
    pathParameters: organizationPathParameters,
    response: organizationResponse,
    summary: 'Update Organization',
    tag: 'Organization',
  }),
  defineRoute({
    audience: 'console',
    description: 'Lists the organizations the signed-in account belongs to.',
    exceptions: [],
    kind: 'list',
    method: 'GET',
    mocks: {
      default: {
        data: [
          ...OWN_ORGANIZATIONS,
        ],
        meta: {
          limit: 20,
          mode: 'page' as const,
          page: 1,
          total_items: OWN_ORGANIZATIONS.length,
          total_pages: 1,
        },
      },
    },
    operationId: 'listOrganizations',
    path: 'organizations',
    query: ownOrganizationListQuery,
    response: ownOrganizationListResponse,
    summary: 'List Organizations',
    tag: 'Organization',
    unreachable: {
      empty: "The organization the session acts for is always one of the person's.",
    },
  }),
  defineRoute({
    audience: 'console',
    description: 'Gets what an action on the organization reaches.',
    exceptions: [
      iamExceptions.organizationNotFound,
    ],
    method: 'GET',
    mocks: {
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
// turystack:if workspaces
          {
            count: 1,
            kind: 'workspace',
            sample: [
              {
                id: 'wks_00UTbSUAG02x9PFtylfv9KaG',
                label: 'Financeiro',
              },
            ],
          },
// turystack:end
        ],
        notice: 'iam.leaves_current_organization',
        reversible: false,
      },
      error: ORGANIZATION_NOT_FOUND,
      irreversible: {
        action: 'delete',
        blocking: [],
        impacted: [],
        notice: 'iam.leaves_current_organization',
        reversible: false,
      },
      notice: {
        action: 'delete',
        blocking: [],
        impacted: [],
        notice: 'iam.leaves_current_organization',
        reversible: false,
      },
    },
    operationId: 'getOrganizationImpact',
    path: 'organizations/{organization_id}/impact',
    pathParameters: organizationPathParameters,
    query: organizationImpactQuery,
    response: organizationImpactResponse,
    summary: 'Get Organization Impact',
    tag: 'Organization',
    unreachable: {
      blocked:
// turystack:if workspaces
        'Nothing blocks deleting an organization past the permission: its members, workspaces and invitations go with it.',
// turystack:else
        'Nothing blocks deleting an organization past the permission: its members and invitations go with it.',
// turystack:end
    },
  }),
// turystack:if open_sign_up
  defineRoute({
    audience: 'console',
    body: createOrganizationBody,
    description: 'Creates another organization for the signed-in account.',
    exceptions: [
      iamExceptions.slugTaken,
    ],
    method: 'POST',
    mocks: {
      default: ({
        body,
      }: MockContext<z.output<typeof createOrganizationBody>>) => {
        const founded: OwnOrganization = {
          current: false,
          name: body.name,
          organization_id: 'org_00UTbSFhz02xXVYdtG1RZroO',
          role: {
            key: 'owner',
            name: 'Proprietária',
            role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
          },
          slug: 'nova-organizacao',
// turystack:if workspaces
          workspace_mode: 'single',
// turystack:end
        }

        return founded
      },
      denied: failure(
        403,
        'access.forbidden',
        'Você não tem permissão para criar organizações.',
      ),
      error: failure(
        400,
        'validation.invalid_payload',
        'Dê um nome à organização.',
      ),
    },
    operationId: 'createOrganization',
    path: 'organizations',
    response: ownOrganizationItem,
    status: 201,
    summary: 'Create Organization',
    tag: 'Organization',
  }),
// turystack:end
  defineRoute({
    audience: 'console',
    can: 'none',
    description: 'Deletes the organization the session acts for.',
    exceptions: [
      iamExceptions.organizationNotFound,
    ],
    impact: 'read',
    kind: 'delete',
    method: 'DELETE',
    mocks: {
      error: ORGANIZATION_NOT_FOUND,
    },
    operationId: 'deleteOrganization',
    path: 'organizations/{organization_id}',
    pathParameters: organizationPathParameters,
    summary: 'Delete Organization',
    tag: 'Organization',
  }),
]

// turystack:if open_sign_up
export type CreateOrganizationBody = z.infer<typeof createOrganizationBody>
// turystack:end
export type OrganizationImpactResponse = z.infer<
  typeof organizationImpactResponse
>
// turystack:if open_sign_up
export type OwnOrganizationItem = z.infer<typeof ownOrganizationItem>
// turystack:end

export type OwnOrganizationListResponse = z.infer<
  typeof ownOrganizationListResponse
>
export type UpdateOrganizationBody = z.infer<typeof updateOrganizationBody>
