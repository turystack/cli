import { posix } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { GeneratedFiles } from '../../../workspace/fs.js'
import { type Features, featuresOf } from '../questions/features.js'
import type { Answers } from '../questions/types.js'
import { generateApiFiles } from './api.js'
import { generateBlueprintFiles } from './blueprint.js'
import { generateContractFiles } from './contract.js'
import { generateDatabaseFiles } from './database.js'
import { generateIamFiles } from './iam.js'
import { generateOAuthClientsFiles } from './oauth-clients.js'
import { generateWebFiles } from './web.js'
import { generateWebUiSourceFiles } from './web-ui-sources.js'
import { generateWorkersFiles } from './workers.js'

type SignInWay = Answers['sign_in'][number]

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

const TENANCIES = [
  'organizations',
  'workspaces',
  'users',
] as const

const PHONE = {
  contact: 'phone',
  phone_code: 'before',
} as const

/** What each set of ways in answers besides itself. */
const WAYS: [
  string,
  Partial<Answers> & {
    sign_in: SignInWay[]
  },
][] = [
  [
    'password alone',
    {
      sign_in: [
        'password',
      ],
    },
  ],
  [
    'google alone',
    {
      sign_in: [
        'google',
      ],
    },
  ],
  [
    'apple alone, the phone proved',
    {
      ...PHONE,
      sign_in: [
        'apple',
      ],
    },
  ],
  [
    'the e-mail code alone',
    {
      sign_in: [
        'email_code',
      ],
    },
  ],
  [
    'the phone code alone',
    {
      ...PHONE,
      sign_in: [
        'phone_code',
      ],
    },
  ],
  [
    'the password and google',
    {
      sign_in: [
        'password',
        'google',
      ],
    },
  ],
  [
    'every way',
    {
      contact: 'both',
      phone_code: 'before',
      sign_in: [
        'password',
        'google',
        'apple',
        'facebook',
        'microsoft',
        'email_code',
        'phone_code',
      ],
    },
  ],
]

/** Every package the ways in reach, keyed by path. */
function projectOf(features: Features): GeneratedFiles {
  const audiences = [
    features.has('company') ? 'console' : 'customer',
    'backoffice',
  ]
  const sites = audiences.filter((audience) => audience !== 'customer')
  const contract = generateContractFiles({
    ...PROJECT,
    audiences,
    features,
  })
  const web = (name: string, kind: 'audience' | 'auth') =>
    generateWebFiles({
      ...NONE,
      ...PROJECT,
      apiBaseUrl: 'http://localhost:3000',
      audience: name,
      domains: [],
      features,
      kind,
      name,
    })
  const packages: Record<string, GeneratedFiles> = {
    'apps/api': {
      ...generateApiFiles({
        ...NONE,
        ...PROJECT,
        audiences,
        features,
        name: 'api',
      }),
      ...contract.api,
    },
    'apps/auth': web('auth', 'auth'),
    'apps/workers': generateWorkersFiles({
      ...NONE,
      ...PROJECT,
      features,
    }),
    ...Object.fromEntries(
      sites.map((audience) => [
        `apps/${audience}`,
        web(audience, 'audience'),
      ]),
    ),
    blueprint: Object.fromEntries(
      Object.entries(
        generateBlueprintFiles({
          apiUrl: 'http://localhost:3000',
          blueprintPassword: 'code-42',
          devDependencies: {},
          features,
          project: 'acme',
          sessionSecret: 'a-secret-of-the-tests-longer-than-32-characters',
        }),
        // Its own entry has a password whatever the product answers.
      ).filter(([path]) => path.startsWith('content/domains/iam/')),
    ),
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
      ...PROJECT,
      clients: [
        {
          callbackPath: '/callback',
          name: 'backoffice',
          organizationKind: 'platform',
          signInLayout: 'centered',
        },
      ],
      features,
    }),
    'packages/web-ui': generateWebUiSourceFiles({
      ...PROJECT,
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

/** `path: line` of every line that says what the project does not do. */
function linesSaying(files: GeneratedFiles, word: RegExp): string[] {
  return Object.entries(files).flatMap(([path, source]) => [
    ...(word.test(path)
      ? [
          path,
        ]
      : []),
    ...source
      .split('\n')
      .filter((line) => word.test(line))
      .map((line) => `${path}: ${line.trim()}`),
  ])
}

/** Imports of a package's own files (`@/…`, `./…`) that no file answers. */
function brokenImportsOf(files: GeneratedFiles): string[] {
  const paths = new Set(Object.keys(files))

  return Object.entries(files)
    .filter(([path]) => /\.tsx?$/u.test(path))
    .flatMap(([path, source]) =>
      [
        ...source.matchAll(/(?:from|import\() ?'((?:@\/|\.\.?\/)[^']+)'/gu),
      ]
        .map((match) => match[1] as string)
        .filter(
          (target) => !/~|routeTree/u.test(target) && !/\.\w+ss$/u.test(target),
        )
        .filter((target) => {
          const root = path.split('/').slice(0, 2).join('/')
          const base = (
            target.startsWith('@/')
              ? `${root}/src/${target.slice(2)}`
              : posix.join(posix.dirname(path), target)
          ).replace(/\.js$/u, '')

          return ![
            '',
            '.ts',
            '.tsx',
            '/index.ts',
            '/index.tsx',
          ].some((ending) => paths.has(`${base}${ending}`))
        })
        .map((target) => `${path} → ${target}`),
    )
}

describe.each(TENANCIES)(
  'the ways in the project was asked for, with %s',
  (tenancy) => {
    it.each(WAYS)('writes %s and nothing of the others', (_name, given) => {
      const files = projectOf(
        featuresOf({
          ...given,
          tenancy,
        }),
      )
      const has = (way: SignInWay) => given.sign_in.includes(way)
      const byCode = has('email_code') || has('phone_code')
      const bySocial = given.sign_in.some((way) =>
        [
          'apple',
          'facebook',
          'google',
          'microsoft',
        ].includes(way),
      )
      const read = (path: string) => files[path] ?? ''
      const contract = read(
        'apps/api/src/controllers/auth/iam/session/session.controller.contract.ts',
      )

      // Every file the generator resolved: no mark, no word left to fill.
      expect(linesSaying(files, /turystack:(?:if|else|end|file-if)/u)).toEqual(
        [],
      )
      expect(linesSaying(files, /__[A-Z][A-Za-z]+(?:_[A-Z]+)*__/u)).toEqual([])
      expect(brokenImportsOf(files)).toEqual([])

      expect(contract.includes("path: 'sign-in',")).toBe(has('password'))
      expect(contract.includes("path: 'sign-in-with-code',")).toBe(byCode)
      expect(contract.includes("path: 'social',")).toBe(bySocial)

      if (!has('password')) {
        expect(linesSaying(files, /password|senha/iu)).toEqual([])
      }

      if (!bySocial) {
        expect(linesSaying(files, /social|provedor/iu)).toEqual([])
      }

      if (!byCode) {
        expect(
          linesSaying(
            files,
            /sign-in-with-code|signInWithCode|code-sign-in|'sign_in'/iu,
          ),
        ).toEqual([])
      }

      for (const provider of [
        'apple',
        'facebook',
        'google',
        'microsoft',
      ] as const) {
        if (!has(provider)) {
          expect(
            linesSaying(files, new RegExp(`${provider}(?!webkit)`, 'iu')),
          ).toEqual([])
        }
      }
    })

    it.each(WAYS)(
      'lets each audience delete its own account, and unlink a provider only where one signs in: %s',
      (_name, given) => {
        const files = projectOf(
          featuresOf({
            ...given,
            tenancy,
          }),
        )
        const social = given.sign_in.some((way) =>
          [
            'apple',
            'facebook',
            'google',
            'microsoft',
          ].includes(way),
        )
        const read = (path: string) => files[path] ?? ''
        const permissions = read(
          'domains/iam/src/entities/permission/permission.constants.ts',
        )

        for (const audience of tenancy === 'users'
          ? [
              'backoffice',
              'customer',
            ]
          : [
              'backoffice',
              'console',
            ]) {
          const name = `${audience.charAt(0).toUpperCase()}${audience.slice(1)}Controller`
          const resources = `apps/api/src/controllers/${audience}/iam`
          const module = read(
            `apps/api/src/modules/audiences/${audience}.module.ts`,
          )

          expect(permissions).toContain(`'${audience}:profile.delete_account'`)
          expect(
            permissions.includes(
              `'${audience}:profile.unlink_social_identity'`,
            ),
          ).toBe(social)
          expect(
            read(`${resources}/account/account.controller.contract.ts`),
          ).toContain("path: 'profile:delete-account',")
          expect(
            read(
              `${resources}/user-social-identity/user-social-identity.controller.contract.ts`,
            ).includes(
              "path: 'user-social-identities/{user_social_identity_id}',",
            ),
          ).toBe(social)
          expect(
            read(
              `${resources}/profile/profile.controller.contract.ts`,
            ).includes('social_identities:'),
          ).toBe(social)
          expect(module).toContain(`Account${name}`)
          expect(module.includes(`UserSocialIdentity${name}`)).toBe(social)
        }

        expect(
          read('domains/iam/src/index.ts').includes(
            'DeleteUserSocialIdentityOrchestrator',
          ),
        ).toBe(social)
      },
    )
  },
)
