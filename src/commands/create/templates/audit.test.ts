import { describe, expect, it } from 'vitest'

import type { GeneratedFiles } from '../../../workspace/fs.js'
import { type Features, featuresOf } from '../questions/features.js'
import type { Answers } from '../questions/types.js'
import { generateApiFiles } from './api.js'
import { generateAuditFiles } from './audit.js'
import { HISTORY_COPY, hasHistory } from './audit-copy.js'
import { generateBlueprintFiles } from './blueprint.js'
import { generateContractFiles } from './contract.js'
import { generateDatabaseFiles } from './database.js'
import { generateIamFiles } from './iam.js'
import { generateWebFiles } from './web.js'
import { copyFor } from './web-copy-conditions.js'
import { generateWebUiSourceFiles } from './web-ui-sources.js'
import { generateWorkersFiles } from './workers.js'

const NONE = {
  dependencies: {},
  devDependencies: {},
}

const LOCALES = [
  'de',
  'en',
  'es',
  'fr',
  'it',
  'pt-br',
] as const

const PROJECT = {
  baseLocale: 'en',
  instance: 54_321,
  locales: LOCALES,
  project: 'acme',
  scope: '@acme',
} as const

const COVERAGE_PAGE =
  'blueprint/content/domains/audit/operation-coverage.mdx' as const

/** The shapes of a project: who owns the data, and how a person signs in. */
const SHAPES: [
  string,
  Partial<Answers>,
][] = [
  [
    'organizations',
    {},
  ],
  [
    'workspaces',
    {
      tenancy: 'workspaces',
    },
  ],
  [
    'people alone',
    {
      tenancy: 'users',
    },
  ],
  [
    'people alone, by phone',
    {
      contact: 'phone',
      other_contact: 'none',
      tenancy: 'users',
    },
  ],
  [
    'organizations, entered by invitation',
    {
      organization_entry: 'invite',
    },
  ],
  [
    'organizations, invited by every channel',
    {
      contact: 'both',
      invite_channels: [
        'email',
        'whatsapp',
        'link',
      ],
      phone_code: 'before',
    },
  ],
  [
    'people alone, registered by the team',
    {
      customer_entry: 'team',
      tenancy: 'users',
    },
  ],
  [
    'people alone, registered by the team or by themselves, by both contacts',
    {
      contact: 'both',
      customer_entry: 'both',
      tenancy: 'users',
    },
  ],
  [
    'organizations, by both contacts',
    {
      contact: 'both',
    },
  ],
  [
    'organizations, signing in with a code',
    {
      sign_in: [
        'email_code',
      ],
    },
  ],
]

/** Every package of a project the history may reach, keyed by path. */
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
  const webApps = Object.fromEntries(
    sites.map((audience) => [
      `apps/${audience}`,
      generateWebFiles({
        ...NONE,
        ...PROJECT,
        apiBaseUrl: 'http://localhost:3000',
        audience,
        domains: [],
        features,
        kind: 'audience',
        name: audience,
      }),
    ]),
  )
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
    'apps/workers': generateWorkersFiles({
      ...NONE,
      ...PROJECT,
      features,
    }),
    ...webApps,
    blueprint: generateBlueprintFiles({
      apiUrl: 'http://localhost:3000',
      blueprintPassword: 'code-42',
      devDependencies: {},
      features,
      project: 'acme',
      sessionSecret: 'a-secret-of-the-tests-longer-than-32-characters',
    }),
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
    'packages/web-ui': generateWebUiSourceFiles({
      ...PROJECT,
      features,
    }),
    ...(features.has('audit') && {
      'domains/audit': generateAuditFiles({
        ...NONE,
        features,
        scope: '@acme',
      }),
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

function quotedIn(source: string): string[] {
  return [
    ...source.matchAll(/^\s*'([a-z_]+)',$/gmu),
  ].map((match) => match[1] as string)
}

function listOf(source: string, name: string): string[] {
  const start = source.indexOf(`export const ${name} = [`)

  return quotedIn(source.slice(start, source.indexOf(']', start))).sort()
}

/** The write operations of the notices, which the library declares for each audience of the map. */
function noticeOperationsOf(files: GeneratedFiles): string[] {
  const source =
    files['apps/api/src/notifications/notification.audiences.ts'] ?? ''

  return [
    ...source.matchAll(
      /\b((?:mark|update)\w+):\s+PERMISSION\.(\w+)\.notification/gu,
    ),
  ].map((match) => `${match[2]} ${match[1]}`)
}

/** The upload the storage library signs, for each audience a file of the project is offered to. */
function storageOperationsOf(files: GeneratedFiles): string[] {
  const source = files['apps/api/src/storage/storage.contexts.ts'] ?? ''
  const audiences = [
    ...source.matchAll(/^ {6}'?([\w-]+)'?: PERMISSION/gmu),
  ].map((match) => match[1])

  return [
    ...new Set(audiences),
  ].map((audience) => `${audience} signUploadUrl`)
}

/** `<audience> <operationId>` of every write operation the contracts declare. */
function writeOperationsOf(files: GeneratedFiles): string[] {
  const declared = Object.entries(files)
    .filter(
      ([path]) =>
        path.endsWith('.controller.contract.ts') ||
        path === 'apps/api/src/contract/routes/oauth.ts',
    )
    .flatMap(([, source]) =>
      source
        .split('defineRoute({')
        .slice(1)
        .filter((route) =>
          /\n\s+method: '(?:DELETE|PATCH|POST|PUT)'/u.test(route),
        )
        .map((route) => {
          const audience = /\n\s+audience: '([\w-]+)'/u.exec(route)?.[1]
          const operationId = /\n\s+operationId: '(\w+)'/u.exec(route)?.[1]

          return `${audience} ${operationId}`
        }),
    )

  return [
    ...declared,
    ...noticeOperationsOf(files),
    ...storageOperationsOf(files),
  ].sort()
}

function coverageRowsOf(page: string) {
  return page
    .split('\n')
    .filter((line) => line.startsWith('| `'))
    .map((line) => {
      const [operation = '', audiences = '', effect = ''] = line
        .slice(1, -1)
        .split('|')
        .map((cell) => cell.trim())

      return {
        actions: [
          ...effect.matchAll(/`([a-z_]+)`/gu),
        ].map((match) => match[1] as string),
        operations: [
          ...audiences.matchAll(/`([\w-]+)`/gu),
        ].map((match) => `${match[1]} ${operation.replaceAll('`', '')}`),
      }
    })
}

describe.each(SHAPES)(
  'a project that keeps the history: %s',
  (_name, given) => {
    const features = featuresOf(given)
    const files = projectOf(features)
    const actions = listOf(
      files['packages/database/src/schema/audit.enums.ts'] ?? '',
      'AUDIT_EVENT_ACTIONS',
    )
    const rows = coverageRowsOf(files[COVERAGE_PAGE] ?? '')

    it('covers every write operation of the API once, and none that is not there', () => {
      expect(rows.flatMap((row) => row.operations).sort()).toEqual(
        writeOperationsOf(files),
      )
    })

    it('names in the coverage only actions the table takes, and leaves none out', () => {
      expect(
        [
          ...new Set(rows.flatMap((row) => row.actions)),
        ].sort(),
      ).toEqual(actions)
    })

    it('records, says and offers the same actions', () => {
      const catalogue =
        files[
          'domains/audit/src/entities/audit-event/audit-event-catalog/iam.catalog.ts'
        ] ?? ''
      const words = copyFor(HISTORY_COPY, features).actions ?? {}

      expect(
        [
          ...catalogue.matchAll(/action: '([a-z_]+)'/gu),
        ]
          .map((match) => match[1])
          .sort(),
      ).toEqual(actions)
      expect(Object.keys(words).sort()).toEqual(actions)
      expect(
        listOf(
          files[
            'packages/web-ui/src/features/history/support/history/history.constants.ts'
          ] ?? '',
          'HISTORY_ACTIONS',
        ),
      ).toEqual(actions)
    })

    it('gives the screen to the backoffice, and to the console where a team shares it', () => {
      for (const audience of [
        'backoffice',
        'console',
      ]) {
        expect(
          files[`apps/${audience}/src/routes/_app/history.tsx`] !== undefined,
          audience,
        ).toBe(
          hasHistory(audience, features) &&
            (audience === 'backoffice' || features.has('company')),
        )
      }
    })

    it('reads the history behind a permission of its own', () => {
      const catalogue =
        files['domains/iam/src/entities/permission/permission.constants.ts'] ??
        ''

      expect(catalogue).toContain("'backoffice:audit.read'")
      expect(catalogue.includes("'console:audit.read'")).toBe(
        features.has('company'),
      )
    })

    it('leaves no question of the template behind', () => {
      const marked = Object.entries(files)
        .filter(([, source]) => /turystack:(?:file-)?if\b/u.test(source))
        .map(([path]) => path)

      expect(marked).toEqual([])
    })
  },
)

describe.each(SHAPES)('a project that keeps none: %s', (_name, given) => {
  const files = projectOf(
    featuresOf({
      ...given,
      audit: 'no',
    }),
  )

  it('writes no file, table, permission, word or test of it', () => {
    const history =
      /audit_event|audit-event|AuditEvent|AUDIT_EVENT|audit\.read|nestjs-audit|@acme\/audit|domains\/audit|features\/history|nav\.history|\/history\b/u
    const named = Object.entries(files)
      .filter(([path, source]) => history.test(`${path}\n${source}`))
      .map(([path]) => path)

    expect(named).toEqual([])
  })
})

describe('hasHistory', () => {
  it('is the platform’s always, and the product’s when a team shares it', () => {
    const people = featuresOf({
      tenancy: 'users',
    })
    const none = featuresOf({
      audit: 'no',
    })

    expect(hasHistory('backoffice', people)).toBe(true)
    expect(hasHistory('console', featuresOf({}))).toBe(true)
    expect(hasHistory('partner', featuresOf({}))).toBe(false)
    expect(hasHistory('backoffice', none)).toBe(false)
    expect(hasHistory('console', none)).toBe(false)
  })
})
