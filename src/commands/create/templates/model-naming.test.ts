import { describe, expect, it } from 'vitest'

import { databaseSchemaOf } from '../../../workspace/database-schema.js'
import { generateDomainFiles } from '../../add/domain/domain-template.js'
import { featuresOf } from '../questions/features.js'
import { generateApiFiles } from './api.js'
import { generateContractFiles } from './contract.js'
import { generateDatabaseFiles } from './database.js'
import { generateIamFiles } from './iam.js'
import { generateOAuthClientsFiles } from './oauth-clients.js'
import { generateWebFiles } from './web.js'

// The fullest shape: every table, route and permission the model has.
const WORKSPACES = featuresOf({
  invite_scope: 'workspaces',
  tenancy: 'workspaces',
})

const scope = '@acme'
const none = {
  dependencies: {},
  devDependencies: {},
}

const i18n = {
  baseLocale: 'en',
  locales: [
    'en',
    'pt-br',
    'es',
  ],
} as const

const database = generateDatabaseFiles({
  features: WORKSPACES,
  ...none,
  baseLocale: i18n.baseLocale,
  databaseName: 'acme',
  project: 'acme',
  scope,
})

/**
 * Every TypeScript file `create` writes that carries the model, keyed by path.
 *
 * `TAB-5` and `TAB-10` are checked in the generated repository by the gates,
 * but only in schema and entity files. A camelCase field in a repository
 * input, a use case or a controller response is the same bug one layer out,
 * and the gates never read it — so this reads everything.
 */
/** The contract, at its two edges: the entity schemas and the route contracts. */
const contract = generateContractFiles({
  audiences: [
    'console',
    'backoffice',
  ],
  features: WORKSPACES,
  locales: i18n.locales,
  project: 'acme',
  scope,
})

const sources: Record<string, string> = Object.fromEntries(
  Object.entries({
    ...prefix('packages/database', database),
    ...prefix('apps/api', contract.api),
    ...prefix('domains/iam', contract.domain),
    ...prefix(
      'domains/iam',
      generateIamFiles({
        features: WORKSPACES,
        ...none,
        scope,
      }),
    ),
    ...prefix(
      'apps/api',
      generateApiFiles({
        features: WORKSPACES,
        instance: 54_321,
        ...none,
        ...i18n,
        audiences: [
          'console',
          'backoffice',
        ],
        name: 'api',
        project: 'acme',
        scope,
      }),
    ),
    ...prefix(
      'apps/auth',
      generateWebFiles({
        features: WORKSPACES,
        ...none,
        ...i18n,
        apiBaseUrl: 'http://localhost:3000',
        audience: 'auth',
        domains: [],
        kind: 'auth',
        name: 'auth',
        project: 'acme',
        scope,
      }),
    ),
    ...prefix(
      'apps/console',
      generateWebFiles({
        features: WORKSPACES,
        ...none,
        ...i18n,
        apiBaseUrl: 'http://localhost:3000',
        audience: 'console',
        domains: [],
        kind: 'audience',
        name: 'console',
        project: 'acme',
        scope,
      }),
    ),
    ...prefix(
      'packages/oauth-clients',
      generateOAuthClientsFiles({
        baseLocale: 'en',
        features: WORKSPACES,
        ...none,
        clients: [
          {
            callbackPath: '/callback',
            name: 'console',
            organizationKind: 'customer',
            signInLayout: 'split',
          },
        ],
        locales: [
          'en',
        ],
        scope,
      }),
    ),
  }).filter(([path]) => /\.tsx?$/.test(path)),
)

function prefix(
  directory: string,
  files: Record<string, string>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(files).map(([path, source]) => [
      `${directory}/${path}`,
      source,
    ]),
  )
}

function camelCase(name: string): string {
  return name.replace(/_([a-z0-9])/g, (_, letter: string) =>
    letter.toUpperCase(),
  )
}

/** Every column the schema declares, in the only spelling it has. */
const COLUMNS = [
  ...new Set(
    [
      ...databaseSchemaOf(database).matchAll(/^ {6}(\w+): schema\./gm),
    ].map((match) => match[1] as string),
  ),
]

/**
 * \`timeZone\` is the spelling \`Intl\` gives the \`time_zone\` column's value:
 * the key of \`Intl.DateTimeFormat\`'s options and of \`resolvedOptions()\`. A
 * line reading or writing that one — the access right after
 * \`resolvedOptions()\`, or the key inside an \`Intl.DateTimeFormat(…)\` or a
 * \`resolvedOptions\` object opened on the two lines above — is the platform's
 * name, not a re-cased column. Every other \`timeZone\` is still a finding.
 */
function isIntlTimeZone(lines: string[], index: number): boolean {
  const line = lines[index] ?? ''
  const readsResolvedTimeZone = /resolvedOptions\(\)\.timeZone\b/u.test(line)

  if (readsResolvedTimeZone) {
    return !/\.timeZone\b/u.test(
      line.replace(/resolvedOptions\(\)\.timeZone\b/gu, ''),
    )
  }

  const declaresTimeZone = /^\s*timeZone\??:/u.test(line)

  if (!declaresTimeZone) {
    return false
  }

  return lines
    .slice(Math.max(0, index - 2), index)
    .some((above) => /Intl\.DateTimeFormat\(|resolvedOptions\(\)/u.test(above))
}

/** The caller's origin, under the names `RequestContext` of `@turystack/nestjs-context` gives it. */
function isRequestContext(lines: readonly string[], index: number): boolean {
  const line = lines[index] ?? ''
  const readsOrigin = /\brequest\?\.(?:ipAddress|userAgent) \?\?/u.test(line)

  if (readsOrigin) {
    return true
  }

  const declaresOrigin = /^\s*(?:ipAddress|userAgent):/u.test(line)

  return (
    declaresOrigin &&
    lines
      .slice(Math.max(0, index - 3), index)
      .some((above) => above.includes(': RequestContext = {'))
  )
}

/** The spellings a layer would invent if it re-cased a column. */
const RECASED = COLUMNS.map(camelCase).filter(
  (name, index) => name !== COLUMNS[index],
)

/** A value that is a type, which is what a parameter's annotation looks like. */
// A parameter typed by an id — `PrefixedId<'org'>`, `Role['role_id']`,
// `typeof role.role_id` — is a local too, with its default or without.
const TYPE_ONLY =
  /^(?:string|number|boolean|Date|PrefixedId<'[a-z]{2,4}'>|[A-Z]\w*\['\w+_id'\]|typeof [\w.]+)(?:\s*\|\s*null)?(?: = null)?,$/

function findings(check: (line: string) => string | null): string[] {
  const found: string[] = []

  for (const [path, source] of Object.entries(sources)) {
    const lines = source.split('\n')

    lines.forEach((line, index) => {
      const intlTimeZone = isIntlTimeZone(lines, index)
      const requestContext = isRequestContext(lines, index)
      const problem = intlTimeZone || requestContext ? null : check(line)

      if (problem) {
        found.push(`${path}:${index + 1} ${problem}`)
      }
    })
  }

  return found
}

describe('the generated model', () => {
  it('reads the columns it guards from the schema', () => {
    expect(COLUMNS).toContain('workspace_mode')
    expect(RECASED).toContain('workspaceMode')
    expect(COLUMNS).toContain('time_zone')
    expect(RECASED).toContain('timeZone')
  })

  it("spares only Intl's own timeZone, never a re-cased column", () => {
    expect(
      isIntlTimeZone(
        [
          'const zone = Intl.DateTimeFormat().resolvedOptions().timeZone',
        ],
        0,
      ),
    ).toBe(true)
    expect(
      isIntlTimeZone(
        [
          "new Intl.DateTimeFormat('en', {",
          '  timeZone: value,',
        ],
        1,
      ),
    ).toBe(true)
    expect(
      isIntlTimeZone(
        [
          '  timeZone: user.time_zone,',
        ],
        0,
      ),
    ).toBe(false)
    expect(
      isIntlTimeZone(
        [
          'profile.user.timeZone',
        ],
        0,
      ),
    ).toBe(false)
    expect(
      isIntlTimeZone(
        [
          'const user = {',
          '  timeZone: row.time_zone,',
        ],
        1,
      ),
    ).toBe(false)
  })

  it('never reads a column under a re-cased name (TAB-5)', () => {
    const access = new RegExp(`\\.(${RECASED.join('|')})\\b`)

    expect(findings((line) => line.match(access)?.[0] ?? null)).toEqual([])
  })

  it('never keys an object or a type by a re-cased column (TAB-5)', () => {
    const key = new RegExp(`^\\s*(${RECASED.join('|')})\\??:\\s*(.*)$`)

    expect(
      findings((line) => {
        const match = line.match(key)

        // A parameter list is the one place a camelCase name is a local, not
        // a field: it is always `name: type,`.
        if (!match) {
          return null
        }

        const isTypeAnnotation = TYPE_ONLY.test(match[2] ?? '')

        return isTypeAnnotation ? null : line.trim()
      }),
    ).toEqual([])
  })

  it('writes every closed-set value in lowercase snake_case (TAB-10)', () => {
    // The permission keys are \`<audience>:<resource>.<action>\` by design
    // (the catalogue's spelling), not values of a column.
    // A column's closed set is declared once, in its domain's enums file (TAB-4).
    const enums = Object.entries(sources).flatMap(([path, source]) =>
      [
        ...(path.endsWith('.enums.ts')
          ? source.matchAll(/= \[([^\]]*)\] as const/g)
          : source.matchAll(/z\s*\.enum\(\s*\[([^\]]*)\]/g)),
      ].flatMap((block) =>
        [
          ...(block[1] ?? '').matchAll(/'([^']*)'/g),
        ].map((value) => value[1] as string),
      ),
    )

    expect(enums).toContain('single')
    expect(
      enums.filter((value) => !/^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/.test(value)),
    ).toEqual([])
  })

  it('compares and stores closed sets by their lowercase value (TAB-10)', () => {
    // Compared against: SCREAMING only, since `name !== 'Error'` is a class.
    // Stored under a closed-set column: any capital at all.
    const shouting =
      /(?:(?:===|!==)\s*'[A-Z][A-Z0-9_]+'|\b(?:status|kind|workspace_mode|purpose|channel|provider|audience):\s*'[^']*[A-Z][^']*')/

    // The words of a screen are keyed by the field or the value they name.
    expect(
      findings((line) => line.match(shouting)?.[0] ?? null).filter(
        (finding) => !finding.includes('/src/i18n/'),
      ),
    ).toEqual([])
  })
})

describe('the error metadata on the wire', () => {
  /** The body of an `AppError` is its metadata, as written. */
  const everything = {
    ...sources,
    ...prefix(
      'domains/orders',
      generateDomainFiles({
        ...none,
        options: {
          entity: 'product',
          idPrefix: 'prd',
          install: false,
          name: 'orders',
          workingDirectory: '/',
        },
        scope,
      }),
    ),
  }

  it('spells every metadata key the libraries answer with in snake_case', () => {
    const camel = /\bresourceIds?\b/u
    const found = Object.entries(everything).flatMap(([path, source]) =>
      source
        .split('\n')
        .filter((line) => camel.test(line))
        .map((line) => `${path}: ${line.trim()}`),
    )

    expect(found).toEqual([])
  })
})
