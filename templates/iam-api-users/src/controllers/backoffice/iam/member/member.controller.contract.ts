import { iamExceptions } from '__SCOPE__/iam'
import { z } from 'zod'

import { ActionImpactSchema } from '@turystack/fields'
import {
  defineRoute,
  type MockContext,
} from '@turystack/nestjs-server/contract'
import { PaginatedResponseSchema } from '@turystack/query-dsl'

import { userRoleSchema } from '__SCOPE__/iam'
import { roleSchema } from '__SCOPE__/iam'

export const memberImpactResponse = ActionImpactSchema()

export const memberListResponse = PaginatedResponseSchema(memberItem)

export const memberPathParameters = userRoleSchema.pick({
  user_role_id: true,
})

export const memberImpactQuery = z.object({
  action: z
    .enum([
      'delete',
    ])
    .meta({
      description: 'Action whose radius is read',
      example: 'delete',
    }),
})

export const changeRoleBody = z
  .object({
    role_id: roleSchema.shape.role_id.meta({
      description: 'Role the member will hold',
      example: 'rol_00UTbRpot02sfVDyugrZeHey',
    }),
  })
  .strict()

type Member = z.input<typeof memberItem>

const ALLOWED = {
  allowed: true,
  reason: null,
}

const LAST_OPERATOR = {
  allowed: false,
  reason: 'iam.last_operator',
}

const MEMBERS: Member[] = [
  {
    can: {
      change_role: LAST_OPERATOR,
      delete: LAST_OPERATOR,
    },
    created_at: new Date('2026-08-12T10:00:00.000Z'),
    user_role_id: 'uro_00UTbSdqC02wF1qAH06PRpRo',
    role: {
      key: 'operator',
      name: 'Operator',
      role_id: 'rol_00UTbRnXx02ycDK28bqmNXUp',
    },
    user: {
// turystack:if email_required
      email: 'ana@acme.com.br',
// turystack:end
      name: 'Ana Ribeiro',
// turystack:if !email_required
      phone: '+5511998877665',
// turystack:end
      user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
    },
  },
  {
    can: {
      change_role: ALLOWED,
      delete: ALLOWED,
    },
    created_at: new Date('2026-09-01T14:25:40.000Z'),
    user_role_id: 'uro_00UTbSh8c02zGukyWpYAXf5E',
    role: {
      key: 'suporte',
      name: 'Suporte',
      role_id: 'rol_00UTbRnXx02ycDK28bqmNXUq',
    },
    user: {
// turystack:if email_required
      email: 'caio@acme.com.br',
// turystack:end
      name: 'Caio Lima',
// turystack:if !email_required
      phone: '+5511944443333',
// turystack:end
      user_id: 'usr_00UTbTIRf02yxSB9VmwRDAoq',
    },
  },
]

function memberOf(id: string | undefined): Member {
  return (
    MEMBERS.find((member) => member.user_role_id === id) ??
    (MEMBERS.at(-1) as Member)
  )
}

const NOT_FOUND = iamExceptions.memberNotFound

const LAST_OPERATOR_FAILURE = iamExceptions.lastOperator

export const memberBackofficeRoutes = [
  defineRoute({
    audience: 'backoffice',
    description: 'Lists the members, with the role each holds.',
    exceptions: [],
    kind: 'list',
    method: 'GET',
    mocks: {
      default: {
        data: MEMBERS,
        meta: {
          limit: 20,
          mode: 'page' as const,
          page: 1,
          total_items: MEMBERS.length,
          total_pages: 1,
        },
      },
    },
    operationId: 'listMembers',
    path: 'members',
    query: memberListQuery,
    response: memberListResponse,
    summary: 'List Members',
    tag: 'UserRole',
    unreachable: {
      empty: "An operator of the platform is always on the team.",
    },
  }),
  defineRoute({
    audience: 'backoffice',
    description: 'One member, with what can be done to them now.',
    exceptions: [
      iamExceptions.memberNotFound,
    ],
    method: 'GET',
    mocks: {
      blocked: MEMBERS[0] as Member,
      default: ({ pathParameters }: MockContext<unknown>) =>
        memberOf(pathParameters.user_role_id),
      error: NOT_FOUND,
    },
    operationId: 'getMember',
    path: 'members/{user_role_id}',
    pathParameters: memberPathParameters,
    response: memberItem,
    summary: 'Get Member',
    tag: 'UserRole',
  }),
  defineRoute({
    audience: 'backoffice',
    description: 'Gets what an action on the member reaches.',
    method: 'GET',
    mocks: {
      blocked: {
        action: 'delete',
        blocking: [
          {
            code: 'iam.last_operator',
            count: 1,
          },
        ],
        impacted: [],
        notice: null,
        reversible: true,
      },
      default: {
        action: 'delete',
        blocking: [],
        impacted: [
          {
            count: 1,
            kind: 'session',
            sample: [
              {
                id: 'ses_00UTbU0Bu02xMA93d06bFB9E',
                label: 'Safari on iOS',
              },
            ],
          },
        ],
        notice: null,
        reversible: true,
      },
      notice: {
        action: 'delete',
        blocking: [],
        impacted: [],
        notice: 'iam.removes_yourself',
        reversible: true,
      },
    },
    operationId: 'getMemberImpact',
    path: 'members/{user_role_id}/impact',
    pathParameters: memberPathParameters,
    query: memberImpactQuery,
    response: memberImpactResponse,
    summary: 'Get Member Impact',
    tag: 'UserRole',
    unreachable: {
      irreversible:
        'Removing a member is always undone: a new invitation brings the person back, so the API never answers reversible: false.',
    },
  }),
  defineRoute({
    audience: 'backoffice',
    body: changeRoleBody,
    can: 'guarded',
    description: 'Gives a member another role.',
    exceptions: [
      iamExceptions.lastOperator,
      iamExceptions.memberNotFound,
    ],
    impact: 'none',
    method: 'POST',
    mocks: {
      default: ({
        body,
        pathParameters,
      }: MockContext<z.output<typeof changeRoleBody>>) => {
        const member = memberOf(pathParameters.user_role_id)

        return {
          ...member,
          role: {
            ...member.role,
            role_id: body.role_id,
          },
        }
      },
      denied: LAST_OPERATOR_FAILURE,
      error: NOT_FOUND,
    },
    operationId: 'changeMemberRole',
    path: 'members/{user_role_id}:change-role',
    pathParameters: memberPathParameters,
    response: memberItem,
    status: 200,
    summary: 'Change Member Role',
    tag: 'UserRole',
  }),
  defineRoute({
    audience: 'backoffice',
    can: 'guarded',
    description: 'Removes a member and ends their access to the backoffice.',
    exceptions: [
      iamExceptions.lastOperator,
      iamExceptions.memberNotFound,
    ],
    impact: 'read',
    method: 'DELETE',
    mocks: {
      denied: LAST_OPERATOR_FAILURE,
      error: NOT_FOUND,
    },
    operationId: 'removeMember',
    path: 'members/{user_role_id}',
    pathParameters: memberPathParameters,
    summary: 'Remove Member',
    tag: 'UserRole',
  }),
]

export type ChangeRoleBody = z.infer<typeof changeRoleBody>
export type MemberImpactResponse = z.infer<typeof memberImpactResponse>
export type MemberListResponse = z.infer<typeof memberListResponse>
