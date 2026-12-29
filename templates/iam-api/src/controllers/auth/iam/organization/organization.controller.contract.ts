// turystack:file-if company
import { iamExceptions } from '__SCOPE__/iam'
import type { z } from 'zod'

import {
  nextActionResponseSchema,
  transactionSchema,
} from '@turystack/nestjs-oauth/contract'
import { defineRoute } from '@turystack/nestjs-server/contract'
import {
  PaginatedResponseSchema,
  PaginationSchema,
  QuerySchema,
  SearchSchema,
  SortSchema,
} from '@turystack/query-dsl'

import { CONSOLE_CALLBACK, EXPIRED } from '@/controllers/auth/iam/session/session.controller.contract.js'
import { organizationSchema } from '__SCOPE__/iam'

export const organizationChoiceQuery = QuerySchema({
  ...transactionSchema.shape,
  pagination: PaginationSchema({
    maxLimit: 50,
  }),
  search: SearchSchema({
    fields: [
      'name',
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

export const organizationChoiceListResponse = PaginatedResponseSchema(
  ownOrganizationItem.pick({
    organization_id: true,
    name: true,
    slug: true,
    role: true,
  }),
)

export const chooseOrganizationBody = transactionSchema
  .extend({
    organization_id: organizationSchema.shape.organization_id.meta({
      description: 'Organization to act for',
      example: 'org_00UTbS6uO030GzsnP45TGzmy',
    }),
  })
  .strict()

export const organizationAuthRoutes = [
  defineRoute({
    audience: 'auth',
    description: 'The organizations a person who just signed in may choose.',
    exceptions: [],
    method: 'GET',
    mocks: {
      default: {
        data: OWN_ORGANIZATIONS.map((organization) => ({
          name: organization.name,
          organization_id: organization.organization_id,
          role: organization.role,
          slug: organization.slug,
        })),
        meta: {
          limit: 20,
          mode: 'page' as const,
          page: 1,
          total_items: OWN_ORGANIZATIONS.length,
          total_pages: 1,
        },
      },
      error: EXPIRED,
    },
    operationId: 'listOrganizations',
    path: 'organizations',
    query: organizationChoiceQuery,
    response: organizationChoiceListResponse,
    summary: 'List Organization Choices',
    tag: 'Organization',
  }),
  defineRoute({
    audience: 'auth',
    body: chooseOrganizationBody,
    description: 'Chooses the organization to act for and completes the pending authorization.',
    exceptions: [
      iamExceptions.outOfScope,
    ],
    method: 'POST',
    mocks: {
      default: {
        next_action: {
          type: 'redirect' as const,
          url: `${CONSOLE_CALLBACK}?code=design`,
        },
      },
      denied: OUT_OF_SCOPE,
      error: EXPIRED,
    },
    operationId: 'chooseOrganization',
    path: 'organization',
    response: nextActionResponseSchema,
    status: 200,
    summary: 'Choose Organization',
    tag: 'Organization',
  }),
]

export type ChooseOrganizationBody = z.infer<typeof chooseOrganizationBody>
export type OrganizationChoiceListResponse = z.infer<
  typeof organizationChoiceListResponse
>
