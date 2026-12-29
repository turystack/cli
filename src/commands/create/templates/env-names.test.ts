import { describe, expect, it } from 'vitest'

import {
  originEnvName as catalogOriginEnvName,
  ENV,
  ENV_ALIASES,
  isCatalogued,
} from '@turystack/nestjs-config/env'

import { API_ENV_NAMES, originEnvName } from '../../../workspace/env-names.js'
import { DEFAULT_FEATURES } from '../questions/features.js'
import { generateApiFiles } from './api.js'
import { generateBlueprintFiles } from './blueprint.js'
import { generateWebFiles, type WebTemplateContext } from './web.js'
import { generateWorkspaceFiles } from './workspace.js'

const AUDIENCES = [
  'console',
  'back-office',
]

function web(kind: WebTemplateContext['kind']) {
  const name = kind === 'auth' ? 'auth' : 'console'

  return generateWebFiles({
    apiBaseUrl: 'http://localhost:3000',
    audience: name,
    baseLocale: 'en',
    dependencies: {},
    devDependencies: {},
    domains: [],
    features: DEFAULT_FEATURES,
    kind,
    locales: [
      'en',
    ],
    name,
    project: 'acme',
    scope: '@acme',
  })
}

/** Every generated file that carries env names, by its path in the project. */
const GENERATED: Record<string, Record<string, string>> = {
  '': generateWorkspaceFiles({
    accessSecret: 'secret',
    apiName: 'api',
    authAppUrl: 'http://localhost:3100',
    devDependencies: {},
    features: DEFAULT_FEATURES,
    instance: 48213,
    origins: AUDIENCES.map((name) => ({
      name,
      url: `http://${name}.acme.localhost:1356`,
    })),
    project: 'acme',
  }),
  'apps/api/': generateApiFiles({
    audiences: AUDIENCES,
    baseLocale: 'en',
    dependencies: {},
    devDependencies: {},
    features: DEFAULT_FEATURES,
    instance: 54_321,
    locales: [
      'en',
    ],
    name: 'api',
    project: 'acme',
    scope: '@acme',
  }),
  'apps/auth/': web('auth'),
  'apps/console/': web('audience'),
  'blueprint/': generateBlueprintFiles({
    apiUrl: 'http://localhost:3000',
    blueprintPassword: 'codigo-42',
    devDependencies: {},
    features: DEFAULT_FEATURES,
    project: 'acme',
    sessionSecret: 'x'.repeat(48),
  }),
}

const ENV_FILES = new Set([
  '.env',
  '.env.example',
])

/** `KEY=value`, and `# KEY=REPLACE` — a key the person fills in later. */
const ENV_KEY = /^(?:#\s*)?([A-Z][A-Z0-9_]*)=/gmu
const SCHEMA = /defineConfigSchema\(\{([\s\S]*?)\n\}\)/gu
const SCHEMA_KEY = /^\s*([A-Z][A-Z0-9_]*)\s*:\s*(.+?),?$/gmu
const ENV_SCHEMA = /envSchema\(([^)]*)\)/gu
const QUOTED = /'([A-Za-z0-9_]+)'/gu

type Key = {
  file: string
  name: string
  /** The validator written beside a schema key; absent for env files and envSchema. */
  validator?: string
}

function keysOf(file: string, contents: string): Key[] {
  const name = file.split('/').at(-1) ?? file
  const isEnvironmentFile = ENV_FILES.has(name)

  if (isEnvironmentFile) {
    return [
      ...contents.matchAll(ENV_KEY),
    ].map((match) => ({
      file,
      name: match[1] ?? '',
    }))
  }

  return [
    ...contents.matchAll(SCHEMA),
  ].flatMap((block) => [
    ...[
      ...(block[1] ?? '').matchAll(SCHEMA_KEY),
    ].map((match) => ({
      file,
      name: match[1] ?? '',
      validator: match[2],
    })),
    ...[
      ...(block[1] ?? '').matchAll(ENV_SCHEMA),
    ].flatMap((call) =>
      [
        ...(call[1] ?? '').matchAll(QUOTED),
      ].map((match) => ({
        file,
        name: match[1] ?? '',
      })),
    ),
  ])
}

const KEYS = Object.entries(GENERATED).flatMap(([directory, files]) =>
  Object.entries(files)
    .filter(([path]) => {
      const isEnvironmentFile = ENV_FILES.has(path.split('/').at(-1) ?? path)

      if (isEnvironmentFile) {
        return true
      }

      return path.endsWith('config.schema.ts')
    })
    .flatMap(([path, contents]) => keysOf(`${directory}${path}`, contents)),
)

/**
 * Every env name a generated project carries is spelled by the catalog in
 * `@turystack/nestjs-config/env`, so the `env-names` gate passes on a fresh
 * project and the libraries read the names the project writes.
 */
describe('env names in a generated project', () => {
  it('reads every env file and the config schema', () => {
    expect(
      [
        ...new Set(KEYS.map((key) => key.file)),
      ].sort(),
    ).toEqual([
      '.env',
      '.env.example',
      'apps/api/src/config/config.schema.ts',
      'apps/auth/.env',
      'apps/auth/.env.example',
      'apps/console/.env',
      'apps/console/.env.example',
      'blueprint/.env',
      'blueprint/.env.example',
    ])
  })

  it.each(
    KEYS.map((key) => [
      key.name,
      key.file,
    ]),
  )('%s (%s) is catalogued', (name) => {
    expect(ENV_ALIASES[name]).toBeUndefined()
    expect(isCatalogued(name)).toBe(true)
  })

  it('takes every catalogued API key from envSchema and every origin from ORIGIN_SCHEMA', () => {
    const handWritten = KEYS.filter(
      (key) => key.validator !== undefined && key.validator !== 'ORIGIN_SCHEMA',
    )

    expect(handWritten).toEqual([])
    expect(
      KEYS.filter((key) => key.validator === 'ORIGIN_SCHEMA')
        .map((key) => key.name)
        .sort(),
    ).toEqual([
      'BACK_OFFICE_ORIGIN',
      'CONSOLE_ORIGIN',
    ])
  })

  it('validates the API with the catalog keys it declares', () => {
    for (const name of API_ENV_NAMES) {
      expect(Object.hasOwn(ENV, name), name).toBe(true)
    }
  })

  it('names the blueprint session secret by its catalog name', () => {
    expect(GENERATED['blueprint/']?.['.env']).toContain(
      'BLUEPRINT_SESSION_SECRET=',
    )
    expect(GENERATED['blueprint/']?.['.env.example']).toContain(
      'BLUEPRINT_SESSION_SECRET=',
    )
  })
})

describe('originEnvName', () => {
  it.each([
    'console',
    'back-office',
    'partner-portal',
    'shop',
  ])('spells %s the way the catalog does', (audience) => {
    expect(originEnvName(audience)).toBe(catalogOriginEnvName(audience))
    expect(isCatalogued(originEnvName(audience))).toBe(true)
  })
})
