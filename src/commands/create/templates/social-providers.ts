import type { Feature, Features } from '../questions/features.js'

// turystack-proof:pattern-data — this file emits env comments as text.

type SocialProvider = {
  /** What the API reads, the public id first. */
  environment: readonly string[]
  feature: Feature
  id: 'apple' | 'facebook' | 'google' | 'microsoft'
  /** Its entry of `SocialAuthModule.register`. */
  module: string
}

const PROVIDERS: readonly SocialProvider[] = [
  {
    environment: [
      'APPLE_CLIENT_ID',
    ],
    feature: 'sign_in_apple',
    id: 'apple',
    module: `      apple: {
        clientIds: [
          config.get('APPLE_CLIENT_ID') ?? '',
        ],
      },
`,
  },
  {
    environment: [
      'FACEBOOK_APP_ID',
      'FACEBOOK_APP_SECRET',
    ],
    feature: 'sign_in_facebook',
    id: 'facebook',
    module: `      facebook: {
        appId: config.get('FACEBOOK_APP_ID') ?? '',
        appSecret: config.get('FACEBOOK_APP_SECRET') ?? '',
      },
`,
  },
  {
    environment: [
      'GOOGLE_CLIENT_ID',
    ],
    feature: 'sign_in_google',
    id: 'google',
    module: `      google: {
        clientIds: [
          config.get('GOOGLE_CLIENT_ID') ?? '',
        ],
      },
`,
  },
  {
    environment: [
      'MICROSOFT_CLIENT_ID',
      'MICROSOFT_TENANT_ID',
    ],
    feature: 'sign_in_microsoft',
    id: 'microsoft',
    module: `      microsoft: {
        clientIds: [
          config.get('MICROSOFT_CLIENT_ID') ?? '',
        ],
        tenantId: config.get('MICROSOFT_TENANT_ID') ?? 'common',
      },
`,
  },
]

/** The providers a person signs in with in this project, by name. */
export function socialProvidersOf(features: Features): SocialProvider[] {
  return PROVIDERS.filter((provider) => features.has(provider.feature))
}

/** The keys of the providers a project did not ask for: no file names them. */
export function unusedSocialEnvNames(features: Features): string[] {
  return PROVIDERS.filter(
    (provider) => !features.has(provider.feature),
  ).flatMap((provider) => provider.environment)
}

/** `A, B and C`, as a sentence lists them. */
export function listed(names: readonly string[]): string {
  return names.length < 2
    ? names.join('')
    : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}

/** The commented keys of an env file; the browser's app takes no secret. */
export function socialEnvLines(
  features: Features,
  options: {
    secrets: boolean
  },
): string {
  const has = (feature: Feature) => features.has(feature)

  return [
    ...(has('sign_in_google')
      ? [
          '# GOOGLE_CLIENT_ID=REPLACE',
        ]
      : []),
    ...(has('sign_in_apple')
      ? [
          '# APPLE_CLIENT_ID=REPLACE',
        ]
      : []),
    ...(has('sign_in_microsoft')
      ? [
          '# MICROSOFT_CLIENT_ID=REPLACE',
          ...(options.secrets
            ? [
                '# One tenant GUID, organizations or consumers; unset admits every tenant.',
              ]
            : []),
          '# MICROSOFT_TENANT_ID=REPLACE',
        ]
      : []),
    ...(has('sign_in_facebook')
      ? [
          ...(options.secrets
            ? [
                '# Facebook needs both: the secret ties each token to this app.',
              ]
            : []),
          '# FACEBOOK_APP_ID=REPLACE',
          ...(options.secrets
            ? [
                '# FACEBOOK_APP_SECRET=REPLACE',
              ]
            : []),
        ]
      : []),
  ].join('\n')
}

/** The ways a person proves who they are, in a line of a diagram. */
export function signInWaysOf(features: Features): string {
  const ways = [
    ...(features.has('sign_in_password')
      ? [
          'password',
        ]
      : []),
    ...(features.has('sign_in_code')
      ? [
          'one-time code',
        ]
      : []),
    ...(features.has('sign_in_social')
      ? [
          'social provider',
        ]
      : []),
  ]

  return ways.join(' or ')
}

/**
 * How the sessions of the examples and the tests were opened: the way every
 * project has first, and another one where there is one.
 */
export function sessionMethodsOf(features: Features): [
  string,
  string,
] {
  const methods = [
    ...(features.has('sign_in_password')
      ? [
          'password',
        ]
      : []),
    // The reset of a password signs in by its code too.
    ...(features.has('account_code')
      ? [
          'code',
        ]
      : []),
    ...(features.has('sign_in_social')
      ? [
          'social',
        ]
      : []),
  ]
  const [first = 'social', second = first] = methods

  return [
    first,
    second,
  ]
}
