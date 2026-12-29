import { describe, expect, it } from 'vitest'

import { DEFAULT_FEATURES } from '../commands/create/questions/features.js'
import { generateApiFiles } from '../commands/create/templates/api.js'
import { generateWebFiles } from '../commands/create/templates/web.js'
import { generateWorkspaceFiles } from '../commands/create/templates/workspace.js'
import { devUrl, PORTLESS_DEV, portlessName } from './portless.js'

type Manifest = {
  engines: {
    node: string
  }
  portless?: {
    name: string
    script: string
  }
  scripts: Record<string, string>
}

function manifest(files: Record<string, string>): Manifest {
  return JSON.parse(files['package.json'] ?? '{}') as Manifest
}

describe('portless names', () => {
  it('puts the app under the project, on the plain-HTTP port', () => {
    expect(portlessName('console', 'agenda-facil')).toBe('console.agenda-facil')
    expect(devUrl('api', 'acme')).toBe('http://api.acme.localhost:1356')
    expect(PORTLESS_DEV).toBe(
      'PORTLESS_STATE_DIR=$HOME/.portless-1356 PORTLESS_PORT=1356 PORTLESS_HTTPS=0 portless',
    )
  })
})

describe('every app runs behind portless', () => {
  const web = generateWebFiles({
    apiBaseUrl: devUrl('api', 'acme'),
    audience: 'console',
    baseLocale: 'en',
    dependencies: {},
    devDependencies: {},
    domains: [],
    features: DEFAULT_FEATURES,
    kind: 'audience',
    locales: [
      'en',
    ],
    name: 'console',
    project: 'acme',
    scope: '@acme',
  })
  const api = generateApiFiles({
    audiences: [
      'console',
    ],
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
  })

  it.each([
    [
      'web',
      web,
      'console.acme',
      'vite',
    ],
    [
      'api',
      api,
      'api.acme',
      "tsx watch --exclude '**/node_modules/**' src/main.ts",
    ],
  ])(
    '%s: dev starts portless, dev:app is the real command',
    (_, files, name, command) => {
      const { portless, scripts, engines } = manifest(files)

      expect(scripts.dev).toBe(PORTLESS_DEV)
      expect(scripts['dev:app']).toBe(command)
      expect(portless).toEqual({
        name,
        script: 'dev:app',
      })
      expect(engines.node).toBe('>=24')
    },
  )

  /** The API's own name: a frontend changes nothing between the two. */
  it('serves the Design mock under the API name, building the domains first', () => {
    const { portless, scripts } = manifest(api)

    expect(portless?.name).toBe('api.acme')
    expect(scripts.design).toBe(
      `pnpm --filter '@acme/api^...' run build && ${PORTLESS_DEV} --script design:app`,
    )
    expect(scripts['design:app']).toBe(
      "tsx watch --exclude '**/node_modules/**' src/contract/design.ts",
    )
  })

  it('leaves the Vite port to portless and generates routes before dev:app', () => {
    expect(web['vite.config.ts']).not.toContain('port:')
    expect(manifest(web).scripts['predev:app']).toBe('tsr generate')
    expect(manifest(web).scripts.predev).toBeUndefined()
  })

  it('points the web app at the API by its portless URL', () => {
    expect(web['.env']).toContain('API_URL=http://api.acme.localhost:1356')
  })

  it('installs portless at the root, on Node 24', () => {
    const root = generateWorkspaceFiles({
      accessSecret: 'x',
      apiName: 'api',
      authAppUrl: devUrl('auth', 'acme'),
      devDependencies: {
        portless: '0.15.11',
      },
      features: DEFAULT_FEATURES,
      instance: 48213,
      origins: [
        {
          name: 'console',
          url: devUrl('console', 'acme'),
        },
      ],
      project: 'acme',
    })

    expect(manifest(root).engines.node).toBe('>=24')
    expect(root['.nvmrc']).toBe('24\n')
    expect(root['.env']).toContain(
      'CONSOLE_ORIGIN=http://console.acme.localhost:1356',
    )
  })
})
