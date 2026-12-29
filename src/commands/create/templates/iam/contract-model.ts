// turystack-proof:pattern-data — this file emits source text.

export type IamContractDeclaration =
  | 'changePasswordBody'
  | 'emptyBody'
  | 'memberList'
  | 'nextActionResponse'
  | 'organizationMock'
  | 'organizationResponse'
  | 'ownOrganizationItem'
  | 'ownOrganizations'
  | 'requestCodeResponse'
  | 'sessionList'
  | 'sessionMocks'
  | 'signOutMocks'
  | 'verificationBodies'

/**
 * The declarations the route contracts of several audiences read, rendered
 * once into each audience's own contract, never imported from another
 * audience's (`gate:audience-imports`). `contract.ts` says which contract of
 * each audience holds which, ahead of its routes: a declaration reads a
 * sibling by its name, since both land in the same module. `client` is the
 * application the sessions of the mocks are signed in to, by the two methods.
 */
export function renderIamContractDeclarations(
  scope: string,
  client: string,
  [sessionMethod, otherMethod]: readonly [
    string,
    string,
  ],
): Record<IamContractDeclaration, () => string> {
  return {
    changePasswordBody: () => `import { z } from 'zod'

import { PasswordSchema } from '@turystack/fields'

export const changePasswordBody = z
  .object({
    current_password: z.string().min(1).optional().meta({
      description: 'Password now; omitted when none is set',
      example: 'Sup3r-Secret-Passw0rd!',
    }),
    password: PasswordSchema().meta({
      description: 'New password',
      example: 'An0ther-Secret-Passw0rd!',
    }),
  })
  .strict()

export type ChangePasswordBody = z.infer<typeof changePasswordBody>
`,
    emptyBody: () => `import { z } from 'zod'

export const emptyBody = z.object({}).strict().optional()

export type EmptyBody = z.infer<typeof emptyBody>
`,
    memberList: () => `import type { z } from 'zod'

import { CanSchema } from '@turystack/fields'
import {
  IdsSchema,
  PaginationSchema,
  QuerySchema,
  SearchSchema,
  SortSchema,
} from '@turystack/query-dsl'
// turystack:if company
import { ListSchema } from '@turystack/query-dsl'
// turystack:end

// turystack:if company
import { membershipSchema } from '${scope}/iam'
// turystack:else
import { userRoleSchema } from '${scope}/iam'
// turystack:end
import { roleSchema } from '${scope}/iam'
import { userSchema } from '${scope}/iam'
// turystack:if workspaces
import { workspaceSchema } from '${scope}/iam'
// turystack:end

// turystack:if company
export const memberItem = membershipSchema
  .pick({
    created_at: true,
    membership_id: true,
    status: true,
  })
// turystack:else
export const memberItem = userRoleSchema
  .pick({
    created_at: true,
    user_role_id: true,
  })
// turystack:end
  .extend({
    can: CanSchema([
      'change_role',
      'delete',
    ]),
    role: roleSchema.pick({
      key: true,
      name: true,
      role_id: true,
    }),
    user: userSchema.pick({
// turystack:if email_required
      email: true,
// turystack:end
      name: true,
// turystack:if !email_required
      phone: true,
// turystack:end
      user_id: true,
    }),
// turystack:if workspaces
    workspace: workspaceSchema
      .pick({
        name: true,
        workspace_id: true,
      })
      .nullable(),
// turystack:end
  })
  .meta({
    id: 'Member',
  })

export const memberListQuery = QuerySchema({
  pagination: PaginationSchema({
    maxLimit: 50,
  }),
  role_id: IdsSchema({
    prefix: 'rol',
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
// turystack:if company
      'status',
// turystack:end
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
// turystack:if company
  status: ListSchema([
    'active',
    'suspended',
  ]),
// turystack:end
})

export type MemberItem = z.infer<typeof memberItem>
`,
    nextActionResponse: () => `import type { z } from 'zod'

import type { nextActionResponseSchema } from '@turystack/nestjs-oauth/contract'

export type NextActionResponse = z.infer<typeof nextActionResponseSchema>
`,
    organizationMock: () => `import type { z } from 'zod'

export type Organization = z.input<typeof organizationResponse>

export function acmeOrganization(): Organization {
  return {
    created_at: new Date('2026-08-12T10:00:00.000Z'),
    name: 'Acme Viagens',
    organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
    slug: 'acme-viagens',
    status: 'active',
// turystack:if workspaces
    workspace_mode: 'multi',
// turystack:end
  }
}
`,
    organizationResponse: () => `import type { z } from 'zod'

import { organizationSchema } from '${scope}/iam'

export const organizationResponse = organizationSchema
  .pick({
    created_at: true,
    name: true,
    organization_id: true,
    slug: true,
    status: true,
// turystack:if workspaces
    workspace_mode: true,
// turystack:end
  })
  .meta({
    id: 'Organization',
  })

export const organizationPathParameters = organizationSchema.pick({
  organization_id: true,
})

export type OrganizationResponse = z.infer<typeof organizationResponse>
`,
    ownOrganizationItem: () => `import { z } from 'zod'

import { organizationSchema, roleSchema } from '${scope}/iam'

export const ownOrganizationItem = organizationSchema
  .pick({
    name: true,
    organization_id: true,
    slug: true,
// turystack:if workspaces
    workspace_mode: true,
// turystack:end
  })
  .extend({
    current: z.boolean().meta({
      description: 'Whether the session acts for it',
      example: true,
    }),
    role: roleSchema.pick({
      key: true,
      name: true,
      role_id: true,
    }),
  })
  .meta({
    id: 'OwnOrganization',
  })
`,
    ownOrganizations: () => `import { iamExceptions } from '${scope}/iam'

export const OWN_ORGANIZATIONS = [
  {
    current: true,
    name: 'Acme Viagens',
    organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
    role: {
      key: 'owner',
      name: 'Proprietária',
      role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
    },
    slug: 'acme-viagens',
// turystack:if workspaces
    workspace_mode: 'multi' as const,
// turystack:end
  },
  {
    current: false,
    name: 'Rota Sul Turismo',
    organization_id: 'org_00UTbSCJ702uW0G0DigW4WMC',
    role: {
      key: 'member',
      name: 'Membro',
      role_id: 'rol_00UTbRpot02sfVDyugrZeHey',
    },
    slug: 'rota-sul-turismo',
// turystack:if workspaces
    workspace_mode: 'single' as const,
// turystack:end
  },
]

export const OUT_OF_SCOPE = iamExceptions.outOfScope
`,
    requestCodeResponse: () => `import type { z } from 'zod'

import { otpDispatchSchema } from '${scope}/iam'

export const requestCodeResponse = otpDispatchSchema

export type RequestCodeResponse = z.infer<typeof requestCodeResponse>
`,
    sessionList: () => `import { z } from 'zod'

import {
  PaginatedResponseSchema,
  PaginationSchema,
  QuerySchema,
} from '@turystack/query-dsl'

import { sessionSchema } from '${scope}/iam'

export const sessionItem = sessionSchema
  .pick({
    client: true,
    created_at: true,
    device: true,
    expires_at: true,
    last_used_at: true,
    location: true,
    method: true,
    session_id: true,
  })
  .extend({
    current: z.boolean().meta({
      description: 'Whether this request rides on it',
      example: true,
    }),
  })
  .meta({
    id: 'Session',
  })

export const sessionListQuery = QuerySchema({
  pagination: PaginationSchema({
    maxLimit: 50,
  }),
})

export const sessionListResponse = PaginatedResponseSchema(sessionItem)

export const sessionPathParameters = sessionSchema.pick({
  session_id: true,
})

export const revokedSessionsResponse = z.object({
  revoked: z.number().int().meta({
    description: 'Sessions signed out',
    example: 2,
  }),
})

export type RevokedSessionsResponse = z.infer<typeof revokedSessionsResponse>

export type SessionListResponse = z.infer<typeof sessionListResponse>
`,
    sessionMocks: () => `import { iamExceptions } from '${scope}/iam'
import type { z } from 'zod'

import { failure } from '@turystack/nestjs-server/contract'

const SIGNED_OUT = failure(
  401,
  'access.unauthorized',
  'Sua sessão terminou. Entre de novo.',
)

type Session = z.input<typeof sessionItem>

const SESSION_PAGE_SIZE = 10

const OTHER_DEVICES = [
  'Firefox on Windows',
  'Chrome on Android',
  'Edge on Windows',
  'Safari on macOS',
  null,
]

const OTHER_LOCATIONS = [
  'Rio de Janeiro, Brasil',
  'Lisboa, Portugal',
  null,
]

const SESSIONS: Session[] = [
  {
    client: '${client}',
    created_at: new Date('2026-09-07T09:41:33.000Z'),
    current: true,
    device: 'Chrome on macOS',
    expires_at: new Date('2026-09-14T09:41:33.000Z'),
    last_used_at: new Date('2026-09-07T09:41:33.000Z'),
    location: 'São Paulo, Brasil',
    method: '${sessionMethod}',
    session_id: 'ses_00UTbTz3Q02vbMIZo4Vbukdc',
  },
  {
    client: '${client}',
    created_at: new Date('2026-09-03T18:02:11.000Z'),
    current: false,
    device: 'Safari on iOS',
    expires_at: new Date('2026-09-10T18:02:11.000Z'),
    last_used_at: new Date('2026-09-06T21:15:40.000Z'),
    location: null,
    method: '${otherMethod}',
    session_id: 'ses_00UTbU0Bu02xMA93d06bFB9E',
  },
]

function signedInEverywhere(): Session[] {
  const [current] = SESSIONS
  const hour = 60 * 60 * 1000
  const elsewhere = Array.from(
    {
      length: 35,
    },
    (_, index): Session => {
      const lastUsedAt = new Date(
        Date.parse('2026-09-07T08:00:00.000Z') - index * 5 * hour,
      )

      return {
        client: '${client}',
        created_at: new Date(lastUsedAt.getTime() - 2 * hour),
        current: false,
        device: OTHER_DEVICES[index % OTHER_DEVICES.length] ?? null,
        expires_at: new Date(lastUsedAt.getTime() + 7 * 24 * hour),
        last_used_at: lastUsedAt,
        location: OTHER_LOCATIONS[index % OTHER_LOCATIONS.length] ?? null,
        method: ${otherMethod === sessionMethod ? `'${sessionMethod}'` : `index % 3 === 0 ? '${otherMethod}' : '${sessionMethod}'`},
        session_id: \`ses_00UTbTz3Q02vbMIZo4Vb\${String(index).padStart(4, '0')}\`,
      }
    },
  )

  return [
    current as Session,
    ...elsewhere,
  ]
}

function sessionPage(data: Session[]) {
  return {
    data,
    meta: {
      limit: SESSION_PAGE_SIZE,
      mode: 'page' as const,
      page: 1,
      total_items: data.length,
      total_pages: Math.ceil(data.length / SESSION_PAGE_SIZE),
    },
  }
}

export function sessionMocks() {
  return {
    list: {
      alone: sessionPage(SESSIONS.filter((session) => session.current)),
      default: sessionPage(SESSIONS),
      error: SIGNED_OUT,
      many: sessionPage(signedInEverywhere()),
    },
    revoke: {
      error: iamExceptions.sessionNotFound,
    },
    revokeOthers: {
      error: SIGNED_OUT,
    },
  }
}
`,
    signOutMocks:
      () => `import { failure } from '@turystack/nestjs-server/contract'

export function signOutMocks() {
  return {
    error: failure(
      400,
      'validation.invalid_payload',
      'Esta rota não recebe nenhum campo.',
    ),
  }
}
`,
    verificationBodies: () => `import { z } from 'zod'

import { OtpCodeSchema } from '@turystack/fields'

// turystack:if email_verification
import { otpChannelSchema } from '${scope}/iam'
// turystack:end
import { userSchema } from '${scope}/iam'

// turystack:if email_proof
export const emailChangeBody = z
  .object({
// turystack:if email_required
    email: userSchema.shape.email.meta({
// turystack:else
    email: userSchema.shape.email.unwrap().meta({
// turystack:end
      description: 'The new sign-in address',
      example: 'ana.nova@acme.com.br',
    }),
  })
  .strict()

export const emailChangeConfirmationBody = z
  .object({
    code: OtpCodeSchema().meta({
      description: 'Code sent to the new address',
      example: '482913',
    }),
// turystack:if email_required
    email: userSchema.shape.email.meta({
// turystack:else
    email: userSchema.shape.email.unwrap().meta({
// turystack:end
      description: 'The new sign-in address the code went to',
      example: 'ana.nova@acme.com.br',
    }),
  })
  .strict()

// turystack:end
// turystack:if phone_proof
export const phoneChangeBody = z
  .object({
// turystack:if phone_required
    phone: userSchema.shape.phone.meta({
// turystack:else
    phone: userSchema.shape.phone.unwrap().meta({
// turystack:end
      description: 'The new phone',
      example: '+5511955554444',
    }),
  })
  .strict()

export const phoneChangeConfirmationBody = z
  .object({
    code: OtpCodeSchema().meta({
      description: 'Code sent to the new phone',
      example: '482913',
    }),
// turystack:if phone_required
    phone: userSchema.shape.phone.meta({
// turystack:else
    phone: userSchema.shape.phone.unwrap().meta({
// turystack:end
      description: 'The new phone the code went to',
      example: '+5511955554444',
    }),
  })
  .strict()

// turystack:end
// turystack:if email_verification
export const verificationCodeBody = z
  .object({
// turystack:if phone_proof
    channel: otpChannelSchema.extract([
      'email',
    ]).meta({
      description: 'Delivery channel',
      example: 'email',
    }),
// turystack:else
    channel: otpChannelSchema,
// turystack:end
  })
  .strict()

export const verificationBody = z
  .object({
// turystack:if phone_proof
    channel: otpChannelSchema.extract([
      'email',
    ]).meta({
      description: 'Delivery channel',
      example: 'email',
    }),
// turystack:else
    channel: otpChannelSchema,
// turystack:end
    code: OtpCodeSchema().meta({
      description: 'Code sent to the contact',
      example: '482913',
    }),
  })
  .strict()

// turystack:end
// turystack:if email_proof
export type EmailChangeBody = z.infer<typeof emailChangeBody>

export type EmailChangeConfirmationBody = z.infer<
  typeof emailChangeConfirmationBody
>

// turystack:end
// turystack:if phone_proof
export type PhoneChangeBody = z.infer<typeof phoneChangeBody>

export type PhoneChangeConfirmationBody = z.infer<
  typeof phoneChangeConfirmationBody
>

// turystack:end
// turystack:if email_verification
export type VerificationBody = z.infer<typeof verificationBody>

export type VerificationCodeBody = z.infer<typeof verificationCodeBody>
// turystack:end
`,
  }
}
