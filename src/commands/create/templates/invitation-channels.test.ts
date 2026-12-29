import { describe, expect, it } from 'vitest'

import type { GeneratedFiles } from '../../../workspace/fs.js'
import { featuresOf } from '../questions/features.js'
import type { Answers } from '../questions/types.js'
import { generateApiFiles } from './api.js'
import { generateContractFiles } from './contract.js'
import { generateDatabaseFiles } from './database.js'
import { generateIamFiles } from './iam.js'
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

const RETRY_INSTANT_TEST =
  'apps/auth/src/support/retry-instant/retry-instant.test.ts'

/** What an invitation reaches, keyed by path. */
function projectOf(given: Partial<Answers>): GeneratedFiles {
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
  }

  return Object.fromEntries(
    Object.entries(packages).flatMap(([directory, files]) =>
      Object.entries(files).map(([path, source]) => [
        `${directory}/${path}`,
        source,
      ]),
    ),
  )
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

const CONTACTS = {
  contact: 'both',
  phone_code: 'before',
} as const

const PROOF =
  /_proof_hash|provedToken|provedContactOf|contactProvedBy|invitation_contact_unproved/u
const LINK =
  /verify-invitation(?!-client)|VerifyInvitation(?!Client)|send-invitation-code|SendInvitationCode|invitation-link-dialog|InvitationLinkDialog|IssuedInvitation|issuedInvitation|contactToProve|invitation-contact-proof/u
const WHATSAPP =
  /invitation\.whatsapp|invitationWhatsApp|WHATSAPP_INVITATION_TEMPLATE/u
const EMAIL =
  /invitation\.email(?:\.test)?\.(?:js|tsx)|invitationEmail\b|InvitationEmail\b/u
const DELIVERY = /invitation\.topic|invitationTopic/u
const CHOICE = /byWhatsApp/u

describe.each([
  'organizations',
  'users',
  'workspaces',
] as const)('the channels of an invitation, with %s', (tenancy) => {
  it('leaves nothing of the other channels when it goes by e-mail alone', () => {
    const files = projectOf({
      tenancy,
    })

    for (const words of [
      CHOICE,
      LINK,
      PROOF,
      WHATSAPP,
    ]) {
      expect(mentions(files, words)).toEqual([])
    }

    expect(mentions(files, EMAIL).length).toBeGreaterThan(0)
  })

  it('leaves nothing of the e-mail when it goes by WhatsApp alone', () => {
    const files = projectOf({
      contact: 'phone',
      invite_channels: [
        'whatsapp',
      ],
      tenancy,
    })

    for (const words of [
      CHOICE,
      EMAIL,
      LINK,
      PROOF,
    ]) {
      expect(mentions(files, words)).toEqual([])
    }

    expect(
      files['domains/iam/src/notifications/whatsapp/invitation.whatsapp.ts'],
    ).toContain('WHATSAPP_INVITATION_TEMPLATE_NAME')
    expect(files['packages/database/src/schema/iam.ts']).toMatch(
      /invitation_pending_phone_key/u,
    )
  })

  it('sends nothing when the link is copied, and proves the contact by a code', () => {
    const files = projectOf({
      invite_channels: [
        'link',
      ],
      tenancy,
    })

    for (const words of [
      CHOICE,
      DELIVERY,
      EMAIL,
      WHATSAPP,
    ]) {
      expect(mentions(files, words)).toEqual([])
    }

    expect(mentions(files, PROOF).length).toBeGreaterThan(0)
    expect(
      files[
        'domains/iam/src/orchestrators/invitation/verify-invitation/verify-invitation.orchestrator.ts'
      ],
    ).toBeDefined()
  })

  it('refuses a wrong code in the words of a project where only the link asks for one', () => {
    const files = projectOf({
      invite_channels: [
        'link',
      ],
      sign_in: [
        'google',
      ],
      tenancy,
    })

    // That suite reads an API code only as an example of a refusal with no wait.
    const { [RETRY_INSTANT_TEST]: example, ...others } = files

    expect(example).toBeDefined()
    expect(mentions(others, /invalidCode|invalid_code/u)).toEqual([])
    expect(mentions(files, /codeExpired: /u).length).toBeGreaterThan(0)
  })

  it('answers the proved link under a name the API does not strip', () => {
    const files = projectOf({
      invite_channels: [
        'link',
      ],
      tenancy,
    })
    const contract =
      files[
        'apps/api/src/controllers/auth/iam/invitation/invitation.controller.contract.ts'
      ]

    expect(contract).toMatch(
      /verifyInvitationResponse = z\s+\.object\(\{\s+invitation_token:/u,
    )
  })

  it.each([
    'both',
    'choose',
  ] as const)(
    'asks how to send only where who invites chooses: %s',
    (inviteSend) => {
      const files = projectOf({
        ...CONTACTS,
        invite_channels: [
          'email',
          'whatsapp',
        ],
        invite_send: inviteSend,
        tenancy,
      })

      expect(mentions(files, CHOICE).length > 0).toBe(inviteSend === 'choose')
      expect(mentions(files, LINK)).toEqual([])
      expect(mentions(files, EMAIL).length).toBeGreaterThan(0)
      expect(mentions(files, WHATSAPP).length).toBeGreaterThan(0)
    },
  )

  it('leaves no mark or token of the templates behind', () => {
    const files = projectOf({
      ...CONTACTS,
      invite_channels: [
        'email',
        'whatsapp',
        'link',
      ],
      tenancy,
    })

    expect(
      mentions(files, /turystack:(?:if|else|end|file-if)|__[A-Z_]+__/u),
    ).toEqual([])
  })
})

describe('the public preview of an invitation', () => {
  it.each([
    [
      [
        'email',
      ],
    ],
    [
      [
        'email',
        'link',
      ],
    ],
  ] as const)(
    'never says whether the contact has an account: %j',
    (channels) => {
      const contract =
        projectOf({
          invite_channels: [
            ...channels,
          ],
        })[
          'apps/api/src/controllers/auth/iam/invitation/invitation.controller.contract.ts'
        ] ?? ''

      expect(contract).not.toMatch(/has_account|account_exists|registered:/u)
    },
  )
})
