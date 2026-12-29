import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import type { GeneratedFiles } from '../../workspace/fs.js'
import { type Features, featuresOf } from './questions/features.js'
import { generateContractFiles } from './templates/contract.js'
import { generateOAuthClientsFiles } from './templates/oauth-clients.js'
import { generateWebFiles } from './templates/web.js'
import { generateWebUiSourceFiles } from './templates/web-ui-sources.js'

const SOURCE_ROOT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../..',
)

const OAUTH_CONTROLLER = resolve(
  SOURCE_ROOT,
  'nestjs-oauth/src/oauth.controller.ts',
)

// A clone of this repository alone has no libraries beside it: what compares against them shows as skipped, never as passed.
const HAS_OAUTH_SOURCE = existsSync(OAUTH_CONTROLLER)

const SCOPE = '@acme'

const LOCALES = [
  'en',
  'pt-br',
] as const

const FORMS: [
  string,
  Features,
][] = [
  [
    'organizations, by password and provider',
    featuresOf({
      sign_in: [
        'password',
        'google',
      ],
      tenancy: 'organizations',
    }),
  ],
  [
    'workspaces, by code',
    featuresOf({
      sign_in: [
        'email_code',
      ],
      tenancy: 'workspaces',
    }),
  ],
  [
    'users only, by provider',
    featuresOf({
      sign_in: [
        'google',
        'apple',
      ],
      tenancy: 'users',
    }),
  ],
]

/** Every web file of a project: its apps and the two packages they share. */
function webFilesOf(features: Features): GeneratedFiles {
  const files: GeneratedFiles = {}
  const apps = [
    'auth',
    'backoffice',
    ...(features.has('company')
      ? [
          'console',
        ]
      : []),
  ]
  const packages = {
    'packages/oauth-clients': generateOAuthClientsFiles({
      baseLocale: 'en',
      clients: [
        {
          callbackPath: '/callback',
          name: 'backoffice',
          organizationKind: 'platform',
          signInLayout: 'centered',
        },
      ],
      dependencies: {},
      devDependencies: {},
      features,
      locales: LOCALES,
      scope: SCOPE,
    }),
    'packages/web-ui': generateWebUiSourceFiles({
      baseLocale: 'en',
      features,
      locales: LOCALES,
      scope: SCOPE,
    }),
    ...Object.fromEntries(
      apps.map((name) => [
        `apps/${name}`,
        generateWebFiles({
          apiBaseUrl: 'http://localhost:3000',
          audience: name,
          baseLocale: 'en',
          dependencies: {},
          devDependencies: {},
          domains: [],
          features,
          kind: name === 'auth' ? 'auth' : 'audience',
          locales: LOCALES,
          name,
          project: 'acme',
          scope: SCOPE,
        }),
      ]),
    ),
  }

  for (const [directory, sources] of Object.entries(packages)) {
    for (const [path, source] of Object.entries(sources)) {
      files[`${directory}/${path}`] = source
    }
  }

  return files
}

/** The `auth` routes some file writes by hand, each with the file that does: an address, or the auth client's `endpoint('…')`. */
function handWrittenCalls(files: GeneratedFiles): Map<string, string> {
  const calls = new Map<string, string>()

  for (const [path, source] of Object.entries(files)) {
    for (const match of source.matchAll(
      /\bapi\/v1\/auth\/([\w:-]+)|\bendpoint\('([^']*)'\)/gu,
    )) {
      calls.set(match[1] ?? match[2] ?? '', path)
    }
  }

  return calls
}

/** The paths a controller or a route contract declares; the framework escapes a colon by doubling it. */
function declaredPaths(source: string): string[] {
  return [
    ...source.matchAll(/^\s*path: '([^']+)',$/gmu),
  ].map((match) => (match[1] ?? '').replaceAll('::', ':'))
}

function contractPaths(features: Features): string[] {
  const contract = generateContractFiles({
    audiences: [
      ...(features.has('company')
        ? [
            'console',
          ]
        : []),
      'backoffice',
    ],
    features,
    locales: LOCALES,
    project: 'acme',
    scope: SCOPE,
  })

  return Object.entries(contract.api)
    .filter(([path]) => path.startsWith('src/controllers/auth/'))
    .flatMap(([, source]) => declaredPaths(source))
}

/**
 * The SDK is generated from the contract, so it cannot call a route that is
 * gone; an address written by hand can. The sign-in app read
 * `GET auth/transaction` after the library stopped serving it, and every
 * project was born with a blank sign-in.
 */
describe('an auth route the web code calls by hand', () => {
  it.skipIf(!HAS_OAUTH_SOURCE).each(FORMS)(
    'is served by the OAuth library or by the contract: %s',
    async (_, features) => {
      const served = new Set([
        ...declaredPaths(await readFile(OAUTH_CONTROLLER, 'utf8')),
        ...contractPaths(features),
      ])
      const calls = handWrittenCalls(webFilesOf(features))

      expect([
        ...calls.keys(),
      ]).toEqual(
        expect.arrayContaining([
          'authorize',
          'refresh',
          'token',
        ]),
      )
      expect(
        [
          ...calls,
        ]
          .filter(([route]) => !served.has(route))
          .map(([route, path]) => `${path} calls auth/${route}`),
      ).toEqual([])
    },
  )

  it.each(FORMS)(
    'is written as a literal, so the check above reads it: %s',
    (_, features) => {
      const hidden = Object.entries(webFilesOf(features)).flatMap(
        ([path, source]) =>
          [
            ...source.matchAll(
              /(?<!function )\bendpoint\((?!')[^)]*\)|\bapi\/v1\/auth\/\$\{(?!path\})[^}]*\}/gu,
            ),
          ].map((match) => `${path}: ${match[0]}`),
      )

      expect(hidden).toEqual([])
    },
  )
})
