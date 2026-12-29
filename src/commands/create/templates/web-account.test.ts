import { describe, expect, it } from 'vitest'

import type { GeneratedFiles } from '../../../workspace/fs.js'
import { SUPPORTED_LOCALES } from '../../../workspace/locales.js'
import {
  DEFAULT_FEATURES,
  type Features,
  featuresOf,
} from '../questions/features.js'
import { generateWebFiles } from './web.js'
import { generateWebUiSourceFiles } from './web-ui-sources.js'

const ACCOUNT = 'src/features/account'
const DELETION = `${ACCOUNT}/hooks/use-user-account-deletion/use-user-account-deletion`
const SECURITY = `${ACCOUNT}/hooks/use-user-security/use-user-security`
const LINKED = `${ACCOUNT}/components/user-social-identities-card/`

/** What only a project whose people sign in with a provider may say. */
const LINKED_WORDS =
  /social_identit|SocialIdentit|user-social-identit|sign_in_method/u

const WITH_PROVIDER = {
  organizations: featuresOf({
    sign_in: [
      'password',
      'google',
    ],
    tenancy: 'organizations',
  }),
  'people alone': featuresOf({
    sign_in: [
      'password',
      'google',
    ],
    tenancy: 'users',
  }),
  'people alone, by the provider only': featuresOf({
    sign_in: [
      'google',
    ],
    tenancy: 'users',
  }),
}

const WITHOUT_PROVIDER = {
  organizations: featuresOf({
    sign_in: [
      'password',
    ],
    tenancy: 'organizations',
  }),
  'people alone': featuresOf({
    sign_in: [
      'password',
    ],
    tenancy: 'users',
  }),
}

function app(name: string, features: Features): GeneratedFiles {
  return generateWebFiles({
    apiBaseUrl: 'http://localhost:3000',
    audience: name,
    baseLocale: 'en',
    dependencies: {},
    devDependencies: {},
    domains: [],
    features,
    kind: 'audience',
    locales: SUPPORTED_LOCALES,
    name,
    project: 'acme',
    scope: '@acme',
  })
}

function pieces(features: Features): GeneratedFiles {
  return generateWebUiSourceFiles({
    baseLocale: 'en',
    features,
    locales: SUPPORTED_LOCALES,
    scope: '@acme',
  })
}

function appsOf(features: Features): string[] {
  return features.has('company')
    ? [
        'backoffice',
        'console',
      ]
    : [
        'backoffice',
      ]
}

const layoutOf = (files: GeneratedFiles) =>
  Object.values(files).find((source) =>
    source.includes('const accountDeletion = useUserAccountDeletion()'),
  )

describe('deleting the own account', () => {
  it.each(
    Object.entries({
      ...WITH_PROVIDER,
      'organizations, no provider': WITHOUT_PROVIDER.organizations,
    }),
  )('is at the end of the profile of every app, with: %s', (_, features) => {
    for (const name of appsOf(features)) {
      const files = app(name, features)
      const hook = files[`${DELETION}.ts`] ?? ''

      expect(hook).toContain('...deleteAccount.impact({}),')
      expect(hook).toContain('enabled: open,')
      expect(hook).toMatch(/await mutateAsync\(\)\s+await signOut\(\)/u)
      expect(files[`${DELETION}.test.tsx`]).toBeDefined()
      expect(layoutOf(files)).toContain('deletion={accountDeletion}')
      expect(files['react-query-sdk.config.ts']).toContain(
        'deleteAccount: false,',
      )
    }
  })

  it('stays out of an app whose audience has no such route', () => {
    const files = app('partner', DEFAULT_FEATURES)

    expect(files[`${DELETION}.ts`]).toBeUndefined()
    expect(layoutOf(files)).toBeUndefined()
    expect(files['react-query-sdk.config.ts'] ?? '').not.toContain(
      'deleteAccount',
    )
  })

  it('counts organizations only where there are any', () => {
    const card = `${ACCOUNT}/components/user-account-deletion-card/user-account-deletion-card.tsx`

    expect(pieces(WITH_PROVIDER.organizations)[card]).toContain(
      "t('kinds.organization'",
    )
    expect(pieces(WITH_PROVIDER['people alone'])[card]).not.toContain(
      'organization',
    )
  })

  it('is proved in the browser by a person of the case’s own', () => {
    const index =
      app('backoffice', DEFAULT_FEATURES)['e2e/index.e2e.test.ts'] ?? ''

    expect(index).toContain("await run.createOperator('operator-stays')")
    expect(index.split("label: 'operator-leaves',")).toHaveLength(2)
    // The console's person is its organization's only owner: the case reads why the account stays.
    expect(app('console', DEFAULT_FEATURES)['e2e/index.e2e.test.ts']).toContain(
      'iam.errors.last_owner',
    )
  })
})

describe('unlinking a provider account', () => {
  it.each(Object.entries(WITH_PROVIDER))(
    'is in the profile, with: %s',
    (_, features) => {
      const ui = pieces(features)

      expect(ui[`${LINKED}user-social-identities-card.tsx`]).toContain(
        'GoogleColorIcon',
      )
      expect(ui[`${LINKED}user-social-identities-card.tsx`]).not.toContain(
        'AppleIcon',
      )
      expect(ui[`${LINKED}user-social-identities-card.test.tsx`]).toContain(
        'USER_SOCIAL_PROVIDER_NAMES.google',
      )

      for (const name of appsOf(features)) {
        const files = app(name, features)

        expect(files[`${SECURITY}.ts`]).toContain(
          'queryClient.setQueryData(getProfile.key(), profile)',
        )
        expect(files['react-query-sdk.config.ts']).toContain(
          'deleteUserSocialIdentity: false,',
        )
      }
    },
  )

  it.each(Object.entries(WITHOUT_PROVIDER))(
    'leaves nothing behind without a provider: %s',
    (_, features) => {
      const trees = [
        pieces(features),
        ...appsOf(features).map((name) => app(name, features)),
      ]

      for (const files of trees) {
        expect(
          Object.entries(files)
            .filter(
              ([path, source]) =>
                LINKED_WORDS.test(path) || LINKED_WORDS.test(source),
            )
            .map(([path]) => path),
        ).toEqual([])
      }
    },
  )

  it('proves in the browser what a test person has: none, or the only way in', () => {
    const [mixed, only] = [
      WITH_PROVIDER['people alone'],
      WITH_PROVIDER['people alone, by the provider only'],
    ].map(
      (features) => app('backoffice', features)['e2e/index.e2e.test.ts'] ?? '',
    )

    expect(mixed).toContain("'shows no linked accounts to who has none'")
    expect(mixed).not.toContain("'keeps the only linked account, and says why'")
    expect(only).toContain("'keeps the only linked account, and says why'")
    expect(only).not.toContain("'shows no linked accounts to who has none'")
  })
})
