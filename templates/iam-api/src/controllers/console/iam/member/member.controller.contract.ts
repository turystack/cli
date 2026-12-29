import { iamExceptions } from '__SCOPE__/iam'
import { z } from 'zod'

import { ActionImpactSchema } from '@turystack/fields'
import {
  defineRoute,
  type MockContext,
} from '@turystack/nestjs-server/contract'
import { PaginatedResponseSchema } from '@turystack/query-dsl'

import { membershipSchema } from '__SCOPE__/iam'
import { roleSchema } from '__SCOPE__/iam'

export const memberImpactResponse = ActionImpactSchema()

export const memberListResponse = PaginatedResponseSchema(memberItem)

export const memberPathParameters = membershipSchema.pick({
  membership_id: true,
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

const LAST_OWNER = {
  allowed: false,
  reason: 'iam.last_owner',
}

const MEMBERS: Member[] = [
  {
    can: {
      change_role: LAST_OWNER,
      delete: LAST_OWNER,
    },
    created_at: new Date('2026-08-12T10:00:00.000Z'),
    membership_id: 'mbr_00UTbSdqC02wF1qAH06PRpRo',
    role: {
      key: 'owner',
      name: 'Proprietária',
      role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
    },
    status: 'active',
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
// turystack:if workspaces
    workspace: null,
// turystack:end
  },
  {
    can: {
      change_role: ALLOWED,
      delete: ALLOWED,
    },
    created_at: new Date('2026-09-01T14:25:40.000Z'),
    membership_id: 'mbr_00UTbSh8c02zGukyWpYAXf5E',
    role: {
      key: 'member',
      name: 'Membro',
      role_id: 'rol_00UTbRpot02sfVDyugrZeHey',
    },
    status: 'active',
// turystack:if workspaces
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
    workspace: {
      name: 'Financeiro',
      workspace_id: 'wks_00UTbSUAG02x9PFtylfv9KaG',
    },
// turystack:else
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
// turystack:end
  },
]

function memberOf(id: string | undefined): Member {
  return (
    MEMBERS.find((member) => member.membership_id === id) ??
    (MEMBERS.at(-1) as Member)
  )
}

const NOT_FOUND = iamExceptions.membershipNotFound

const LAST_OWNER_FAILURE = iamExceptions.lastOwner

export const memberConsoleRoutes = [
  defineRoute({
    audience: 'console',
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
    tag: 'Membership',
    unreachable: {
      empty: "The organization's owner is always one of its members.",
    },
  }),
  defineRoute({
    audience: 'console',
    description: 'One member, with what can be done to them now.',
    exceptions: [
      iamExceptions.membershipNotFound,
    ],
    method: 'GET',
    mocks: {
      blocked: MEMBERS[0] as Member,
      default: ({ pathParameters }: MockContext<unknown>) =>
        memberOf(pathParameters.membership_id),
      error: NOT_FOUND,
    },
    operationId: 'getMember',
    path: 'members/{membership_id}',
    pathParameters: memberPathParameters,
    response: memberItem,
    summary: 'Get Member',
    tag: 'Membership',
  }),
  defineRoute({
    audience: 'console',
    description: 'Gets what an action on the member reaches.',
    method: 'GET',
    mocks: {
      blocked: {
        action: 'delete',
        blocking: [
          {
            code: 'iam.last_owner',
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
    path: 'members/{membership_id}/impact',
    pathParameters: memberPathParameters,
    query: memberImpactQuery,
    response: memberImpactResponse,
    summary: 'Get Member Impact',
    tag: 'Membership',
    unreachable: {
      irreversible:
        'Removing a member is always undone: a new invitation brings the person back, so the API never answers reversible: false.',
    },
  }),
  defineRoute({
    audience: 'console',
    body: changeRoleBody,
    can: 'guarded',
    description: 'Gives a member another role.',
    exceptions: [
      iamExceptions.lastOwner,
      iamExceptions.membershipNotFound,
    ],
    impact: 'none',
    method: 'POST',
    mocks: {
      default: ({
        body,
        pathParameters,
      }: MockContext<z.output<typeof changeRoleBody>>) => {
        const member = memberOf(pathParameters.membership_id)

        return {
          ...member,
          role: {
            ...member.role,
            role_id: body.role_id,
          },
        }
      },
      denied: LAST_OWNER_FAILURE,
      error: NOT_FOUND,
    },
    operationId: 'changeMemberRole',
    path: 'members/{membership_id}:change-role',
    pathParameters: memberPathParameters,
    response: memberItem,
    status: 200,
    summary: 'Change Member Role',
    tag: 'Membership',
  }),
  defineRoute({
    audience: 'console',
    can: 'guarded',
    description: 'Removes a member and ends their access.',
    exceptions: [
      iamExceptions.lastOwner,
      iamExceptions.membershipNotFound,
    ],
    impact: 'read',
    method: 'DELETE',
    mocks: {
      denied: LAST_OWNER_FAILURE,
      error: NOT_FOUND,
    },
    operationId: 'removeMember',
    path: 'members/{membership_id}',
    pathParameters: memberPathParameters,
    summary: 'Remove Member',
    tag: 'Membership',
  }),
]

export type ChangeRoleBody = z.infer<typeof changeRoleBody>
export type MemberImpactResponse = z.infer<typeof memberImpactResponse>
export type MemberListResponse = z.infer<typeof memberListResponse>
