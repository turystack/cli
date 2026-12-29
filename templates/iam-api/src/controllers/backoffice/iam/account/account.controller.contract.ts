import { iamExceptions, userSchema } from '__SCOPE__/iam'
import { z } from 'zod'

import { ActionImpactSchema } from '@turystack/fields'
import { defineRoute } from '@turystack/nestjs-server/contract'

export const profileImpactQuery = z.object({
  action: z
    .enum([
      'delete_account',
    ])
    .meta({
      description: 'Action whose radius is read',
      example: 'delete_account',
    }),
})

export const profileImpactResponse = ActionImpactSchema()

export const deletedAccountResponse = userSchema.pick({
  user_id: true,
  name: true,
// turystack:if email
  email: true,
// turystack:end
// turystack:if phone
  phone: true,
// turystack:end
  created_at: true,
})

const SESSIONS = {
  count: 2,
  kind: 'session',
  sample: [
    {
      id: 'ses_00UTbTz3Q02vbMIZo4Vbukdc',
      label: 'Chrome on macOS',
    },
    {
      id: 'ses_00UTbU0Bu02xMA93d06bFB9E',
      label: 'Safari on iOS',
    },
  ],
}

export const accountBackofficeRoutes = [
  defineRoute({
    audience: 'backoffice',
    description: 'Gets what deleting the own account reaches.',
    exceptions: [],
    method: 'GET',
    mocks: {
      blocked: {
        action: 'delete_account',
        blocking: [
          {
// turystack:if company
            code: 'iam.last_owner',
// turystack:else
            code: 'iam.last_operator',
// turystack:end
            count: 1,
          },
        ],
        impacted: [
          SESSIONS,
        ],
        notice: null,
        reversible: false,
      },
      default: {
        action: 'delete_account',
        blocking: [],
        impacted: [
          SESSIONS,
// turystack:if company
          {
            count: 1,
            kind: 'organization',
            sample: [
              {
                id: 'org_00UTbS6uO030GzsnP45TGzmy',
                label: 'Acme Viagens',
              },
            ],
          },
// turystack:end
        ],
        notice: null,
        reversible: false,
      },
      irreversible: {
        action: 'delete_account',
        blocking: [],
        impacted: [
          SESSIONS,
        ],
        notice: null,
        reversible: false,
      },
    },
    operationId: 'getProfileImpact',
    path: 'profile/impact',
    query: profileImpactQuery,
    response: profileImpactResponse,
    summary: 'Get Profile Impact',
    tag: 'Profile',
    unreachable: {
      notice:
        'Deleting the account always lists what it reaches, so the API never answers a notice.',
    },
  }),
  defineRoute({
    audience: 'backoffice',
    description: 'Deletes the own account and ends every session.',
    exceptions: [
// turystack:if company
      iamExceptions.lastOwner,
// turystack:end
      iamExceptions.lastOperator,
    ],
    impact: 'read',
    method: 'POST',
    mocks: {
      default: {
        created_at: new Date('2026-09-01T14:20:02.000Z'),
// turystack:if email
        email: 'ana@acme.com.br',
// turystack:end
        name: 'Ana Ribeiro',
// turystack:if phone
        phone: '+5511998877665',
// turystack:end
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
      },
// turystack:if company
      denied: iamExceptions.lastOwner,
// turystack:else
      denied: iamExceptions.lastOperator,
// turystack:end
    },
    operationId: 'deleteAccount',
    path: 'profile:delete-account',
    response: deletedAccountResponse,
    status: 200,
    summary: 'Delete Account',
    tag: 'Profile',
  }),
]

export type DeletedAccountResponse = z.infer<typeof deletedAccountResponse>
export type ProfileImpactResponse = z.infer<typeof profileImpactResponse>
