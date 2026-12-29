import { describe, expect, it } from 'vitest'

import type { GeneratedFiles } from '../../../workspace/fs.js'
import { type Features, featuresOf } from '../questions/features.js'
import type { Answers } from '../questions/types.js'
import { generateApiFiles } from './api.js'
import { generateContractFiles, iamPermissionCatalogueOf } from './contract.js'
import { generateDatabaseFiles } from './database.js'
import { iamEventCatalogueOf } from './events.js'
import { generateIamFiles } from './iam.js'
import { generateOAuthClientsFiles } from './oauth-clients.js'
import { generateWebFiles } from './web.js'
import { generateWebE2eFiles } from './web-e2e.js'
import { generateWorkersFiles } from './workers.js'

const NONE = {
  dependencies: {},
  devDependencies: {},
}

const PROJECT = {
  baseLocale: 'en',
  instance: 54_321,
  locales: [
    'de',
    'en',
    'es',
    'fr',
    'it',
    'pt-br',
  ],
  project: 'acme',
  scope: '@acme',
} as const

/** What the way into the project reaches, keyed by path. */
function projectOf(given: Partial<Answers>): {
  features: Features
  files: GeneratedFiles
} {
  const features = featuresOf(given)
  const product = features.has('company') ? 'console' : 'customer'
  const audiences = [
    product,
    'backoffice',
  ]
  const sites = audiences.filter((audience) => audience !== 'customer')
  const contract = generateContractFiles({
    ...PROJECT,
    audiences,
    features,
  })
  const webApps = Object.fromEntries(
    [
      'auth',
      ...sites,
    ].map((audience) => {
      const kind = audience === 'auth' ? 'auth' : 'audience'

      return [
        `apps/${audience}`,
        {
          ...generateWebFiles({
            ...NONE,
            ...PROJECT,
            apiBaseUrl: 'http://localhost:3000',
            audience,
            domains: [],
            features,
            kind,
            name: audience,
          }),
          ...generateWebE2eFiles({
            audience,
            baseLocale: 'en',
            features,
            kind,
            scope: '@acme',
          }),
        },
      ]
    }),
  )
  const packages: Record<string, GeneratedFiles> = {
    'apps/api': {
      ...generateApiFiles({
        ...NONE,
        ...PROJECT,
        audiences: [
          'auth',
          ...audiences,
        ],
        features,
        name: 'api',
      }),
      ...contract.api,
    },
    'apps/workers': generateWorkersFiles({
      ...NONE,
      ...PROJECT,
      features,
    }),
    ...webApps,
    'domains/iam': {
      ...generateIamFiles({
        ...NONE,
        features,
        scope: '@acme',
      }),
      ...contract.domain,
    },
    'packages/database': generateDatabaseFiles({
      ...NONE,
      ...PROJECT,
      databaseName: 'acme',
      features,
    }),
    'packages/oauth-clients': generateOAuthClientsFiles({
      ...NONE,
      baseLocale: 'en',
      clients: features.has('company')
        ? [
            {
              callbackPath: '/callback',
              name: product,
              organizationKind: 'customer',
              signInLayout: 'split',
            },
          ]
        : [
            {
              callbackPath: '/callback',
              name: 'backoffice',
              organizationKind: 'platform',
              signInLayout: 'centered',
            },
          ],
      features,
      locales: PROJECT.locales,
      scope: '@acme',
    }),
  }

  return {
    features,
    files: Object.fromEntries(
      Object.entries(packages).flatMap(([directory, files]) =>
        Object.entries(files).map(([path, source]) => [
          `${directory}/${path}`,
          source,
        ]),
      ),
    ),
  }
}

/** Every line that says one of the words, with its path; a path that says it counts too. */
function mentions(files: GeneratedFiles, words: RegExp): string[] {
  return Object.entries(files).flatMap(([path, source]) => [
    ...(words.test(path)
      ? [
          path,
        ]
      : []),
    ...source
      .split('\n')
      .filter((line) => words.test(line))
      .map((line) => `${path}: ${line.trim()}`),
  ])
}

// The code of a contact no account holds keeps the `sign_up` purpose: an invitation sends it too.
const SIGN_UP =
  /features\/sign-up|_auth\/sign-up|sign-up\.e2e|orchestrators\/user\/sign-up|verify-sign-up-client|'\/?sign-up'|`POST sign-up`|SignUp(?:Orchestrator|Client|Open|Form|Body)\b|opensSignUp|operationId: 'signUp'|t\('signUp'\)/u
const FOUNDING =
  /organization-(?:founding|creation|create-form)|~sdk\/organization\/create-organization|console:organization\.create'|CreateOrganizationOrchestrator|createOrganizationBody|'createOrganization'/u
/** The backoffice creates the companies of a project entered by invitation: a person still founds none. */
function outsideTheBackoffice(files: GeneratedFiles): GeneratedFiles {
  return Object.fromEntries(
    Object.entries(files).filter(
      ([path]) =>
        !path.startsWith('apps/backoffice/') &&
        !path.startsWith('apps/api/src/controllers/backoffice/'),
    ),
  )
}

const BY_THE_BACKOFFICE =
  /invite-organization|invite-first-owner|get-customer-organization|InviteOrganization|InviteFirstOwner|inviteFirstOwner|GetCustomerOrganization|founderActorOf|FOUNDER_PERMISSION_KEYS|organization_has_owner|organizationHasOwner|checkIfCanInviteFirstOwner|backoffice:organization\.create|organization_invitation|listOrganizationInvitations|(?:get|resend|revoke)OrganizationInvitation\b|OrganizationInvitation(?:sCard|Sheet|Actions)|organization-owner-|OrganizationOwner/u
const BY_TEAM =
  /customer[-_]?account|CreateCustomer|create-customer|createUserBody|'createUser'|backoffice:user\.create|user-create-|newCustomer|verify-user-contact|VerifyUserContact|UserPhoneVerified|CUSTOMER_ACCOUNT/iu

const CLOSED: [
  string,
  Partial<Answers>,
][] = [
  [
    'a company entered by invitation',
    {
      organization_entry: 'invite',
    },
  ],
  [
    'a company with workspaces, entered by invitation, with every way of signing in',
    {
      contact: 'both',
      organization_entry: 'invite',
      sign_in: [
        'password',
        'email_code',
        'phone_code',
        'google',
        'apple',
      ],
      tenancy: 'workspaces',
    },
  ],
  [
    'customers the team registers',
    {
      customer_entry: 'team',
      tenancy: 'users',
    },
  ],
  [
    'customers the team registers, with every way of signing in',
    {
      contact: 'both',
      customer_entry: 'team',
      sign_in: [
        'password',
        'email_code',
        'phone_code',
        'google',
        'apple',
      ],
      tenancy: 'users',
    },
  ],
]

describe.each(CLOSED)('a closed sign-up: %s', (_name, given) => {
  const { features, files } = projectOf(given)

  it('leaves nothing of the sign-up', () => {
    expect(mentions(files, SIGN_UP)).toEqual([])
  })

  it('refuses a provider nobody holds an account with, where a provider signs in', () => {
    const orchestrator =
      files[
        'domains/iam/src/orchestrators/user/sign-in-with-provider/sign-in-with-provider.orchestrator.ts'
      ]

    if (!features.has('sign_in_social')) {
      expect(orchestrator).toBeUndefined()

      return
    }

    expect(orchestrator).toContain('throw new iamExceptions.signUpClosed()')
    expect(orchestrator).not.toContain('createUserUseCase')
    expect(
      files[
        'apps/api/src/controllers/auth/iam/session/session.controller.contract.ts'
      ],
    ).toContain('sign_up_closed: iamExceptions.signUpClosed')
    expect(files['apps/auth/src/i18n/pt-br/iam/index.ts']).toContain(
      'Nenhuma conta usa este acesso.',
    )
  })

  it('leaves no way for a person to found a company', () => {
    expect(mentions(outsideTheBackoffice(files), FOUNDING)).toEqual([])
    expect(
      iamPermissionCatalogueOf(features).map(({ key }) => key),
    ).not.toContain('console:organization.create')
  })
})

describe('a company entered by invitation', () => {
  const { files } = projectOf({
    organization_entry: 'invite',
  })

  it('keeps the use-case that creates one, and tells who has none how to enter', () => {
    expect(
      files[
        'domains/iam/src/use-cases/organization/create-organization/create-organization.use-case.ts'
      ],
    ).toBeDefined()
    expect(
      files[
        'apps/console/src/features/organization/components/organization-switcher/organization-switcher.tsx'
      ],
    ).toContain("t('byInvitation')")
    expect(files['apps/console/src/i18n/pt-br/iam/index.ts']).toContain(
      'A entrada é por convite',
    )
  })
})

describe.each([
  'organizations',
  'workspaces',
] as const)('a company the backoffice creates, with %s', (tenancy) => {
  const { features, files } = projectOf({
    organization_entry: 'invite',
    tenancy,
  })
  const contract =
    files[
      'apps/api/src/controllers/backoffice/iam/organization/organization.controller.contract.ts'
    ]
  const controller =
    files[
      'apps/api/src/controllers/backoffice/iam/organization/organization.controller.ts'
    ]

  it('creates it with the invitation of its first owner', () => {
    const orchestrator =
      files[
        'domains/iam/src/orchestrators/organization/invite-organization/invite-organization.orchestrator.ts'
      ]

    expect(orchestrator).toContain('this.createOrganizationUseCase.execute(')
    expect(orchestrator).toContain('this.createInvitationUseCase.execute(')
    expect(orchestrator?.includes('createWorkspaceUseCase')).toBe(
      tenancy === 'workspaces',
    )
    expect(
      files[
        'domains/iam/src/orchestrators/invitation/invite-first-owner/invite-first-owner.orchestrator.ts'
      ],
    ).toContain('Organization.checkIfCanInviteFirstOwner(')
  })

  it('answers the six routes, each by its own permission', () => {
    for (const operation of [
      'createOrganization',
      'getOrganizationInvitation',
      'listOrganizationInvitations',
      'inviteFirstOwner',
      'resendOrganizationInvitation',
      'revokeOrganizationInvitation',
    ]) {
      expect(contract).toContain(`operationId: '${operation}'`)
      expect(
        files['apps/api/e2e/backoffice/iam/organization.e2e.test.ts'],
      ).toContain(`@backoffice.${operation}:default`)
    }

    const permissions = iamPermissionCatalogueOf(features).map(({ key }) => key)

    for (const permission of [
      'organization.create',
      'organization_invitation.create',
      'organization_invitation.resend',
      'organization_invitation.revoke',
    ]) {
      expect(controller).toContain(`@ACL(PERMISSION.backoffice.${permission})`)
      expect(permissions).toContain(`backoffice:${permission}`)
    }
  })

  it('opens the form from the list, and the invitations from the company', () => {
    expect(
      files[
        'apps/backoffice/src/features/platform/components/organizations-page-header/organizations-page-header.tsx'
      ],
    ).toContain('<OrganizationOwnerSheet')
    expect(
      files[
        'apps/backoffice/src/routes/_app/organizations/$organizationId.tsx'
      ],
    ).toContain('<OrganizationInvitationsCard')
    expect(
      files['apps/backoffice/e2e/organizations/index.e2e.test.ts'],
    ).toContain('creates an organization, invites its first owner')

    for (const locale of PROJECT.locales) {
      const words = files[`apps/backoffice/src/i18n/${locale}/iam/index.ts`]

      expect(words).toContain('inviteFirstOwner:')
      expect(words).toContain('organization_has_owner:')
    }
  })
})

describe('an open sign-up', () => {
  it.each([
    [
      'company',
      {},
    ],
    [
      'people alone',
      {
        tenancy: 'users' as const,
      },
    ],
  ])('keeps the way in, and nothing of the other ones: %s', (_name, given) => {
    const { features, files } = projectOf(given)

    expect(files['apps/auth/src/routes/_auth/sign-up.tsx']).toBeDefined()
    expect(mentions(files, SIGN_UP).length).toBeGreaterThan(20)
    expect(files['packages/oauth-clients/src/clients.ts']).toContain(
      'export function opensSignUp(',
    )
    expect(mentions(files, FOUNDING).length > 0).toBe(features.has('company'))
    expect(mentions(files, BY_TEAM)).toEqual([])
    expect(mentions(files, BY_THE_BACKOFFICE)).toEqual([])
    expect(mentions(files, /byInvitation/u)).toEqual([])
  })
})

describe.each([
  'both',
  'team',
] as const)('a customer registered by the team: %s', (customer_entry) => {
  const { features, files } = projectOf({
    customer_entry,
    tenancy: 'users',
  })

  it('opens the account in the backoffice, by its own permission', () => {
    expect(
      files[
        'apps/api/src/controllers/backoffice/iam/user/user.controller.contract.ts'
      ],
    ).toContain("operationId: 'createUser'")
    expect(
      files['apps/api/src/controllers/backoffice/iam/user/user.controller.ts'],
    ).toContain('@ACL(PERMISSION.backoffice.user.create)')
    expect(iamPermissionCatalogueOf(features).map(({ key }) => key)).toContain(
      'backoffice:user.create',
    )
    expect(
      files[
        'apps/backoffice/src/features/users/components/user-create-form/user-create-form.tsx'
      ],
    ).toBeDefined()
    expect(files['apps/backoffice/e2e/users/index.e2e.test.ts']).toContain(
      'registers a customer from the header',
    )
  })

  it('tells the person, who proves the contact by the ways that exist', () => {
    expect(
      files['domains/iam/src/notifications/emails/customer-account.email.tsx'],
    ).toBeDefined()
    expect(
      files[
        'domains/iam/src/notifications/whatsapp/customer-account.whatsapp.ts'
      ],
    ).toBeUndefined()
    expect(
      files[
        'domains/iam/src/orchestrators/user/reset-password/reset-password.orchestrator.ts'
      ],
    ).toContain('verifyUserContactUseCase')
    expect(files['apps/workers/src/i18n/pt-br/iam/index.ts']).toContain(
      'Sua conta está pronta',
    )
  })

  it('keeps the sign-up only where the person may open the account alone', () => {
    expect(files['apps/auth/src/routes/_auth/sign-up.tsx'] !== undefined).toBe(
      customer_entry === 'both',
    )
  })
})

describe('a customer with no e-mail, registered by the team', () => {
  const { features, files } = projectOf({
    contact: 'phone',
    customer_entry: 'team',
    other_contact: 'none',
    tenancy: 'users',
  })

  it('is told by WhatsApp, with the template of the stage', () => {
    expect(
      files[
        'domains/iam/src/notifications/whatsapp/customer-account.whatsapp.ts'
      ],
    ).toContain('WHATSAPP_CUSTOMER_ACCOUNT_TEMPLATE_NAME')
    expect(
      files['domains/iam/src/notifications/emails/customer-account.email.tsx'],
    ).toBeUndefined()
    expect(
      mentions(files, /WHATSAPP_CUSTOMER_ACCOUNT_TEMPLATE_LANGUAGES/u).some(
        (line) => line.startsWith('apps/workers/'),
      ),
    ).toBe(true)
    expect(
      iamEventCatalogueOf(features).map(({ constant }) => constant),
    ).toContain('UserPhoneVerified')
  })
})
