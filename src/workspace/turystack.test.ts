import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { DEFAULT_FEATURES } from '../commands/create/questions/features.js'
import {
  BLUEPRINT_OVERRIDES,
  generateWorkspaceFiles,
} from '../commands/create/templates/workspace.js'
import {
  resolvePackageSource,
  TURYSTACK_PACKAGES,
  turystackOverrides,
  turystackSpecs,
} from './turystack.js'

const ROOT = '/work/turystack'
const TARGET = '/work/products/acme'

function rootManifest(overrides: Record<string, string>) {
  return JSON.parse(
    generateWorkspaceFiles({
      accessSecret: 'secret',
      apiName: 'api',
      authAppUrl: 'http://localhost:3100',
      devDependencies: {},
      features: DEFAULT_FEATURES,
      instance: 48213,
      origins: [],
      overrides,
      project: 'acme',
    })['package.json'] ?? '{}',
  ) as {
    pnpm?: {
      overrides?: Record<string, string>
    }
  }
}

describe('turystackOverrides', () => {
  /**
   * One spec per package, relative to the workspace root: every importer,
   * and every library that asks for another by a registry range, resolves a
   * Turystack package to the same source — one copy in the virtual store.
   */
  it('pins every Turystack package to the source root in local mode', () => {
    const overrides = turystackOverrides(TARGET, ROOT, false)

    expect(Object.keys(overrides).sort()).toEqual(
      Object.keys(TURYSTACK_PACKAGES).sort(),
    )
    expect(overrides['@turystack/nestjs-database']).toBe(
      'file:../../turystack/nestjs-database',
    )
  })

  it('agrees with the spec the root manifest itself declares', () => {
    const overrides = turystackOverrides(TARGET, ROOT, false)
    const declared = turystackSpecs(
      TARGET,
      ROOT,
      [
        '@turystack/config',
      ],
      false,
    )

    expect(overrides['@turystack/config']).toBe(declared['@turystack/config'])
  })

  it('pins nothing on the registry', () => {
    expect(turystackOverrides(TARGET, undefined, true)).toEqual({})
  })

  it('lands in the root manifest as pnpm.overrides', () => {
    const overrides = turystackOverrides(TARGET, ROOT, false)

    expect(rootManifest(overrides).pnpm?.overrides).toEqual({
      ...overrides,
      ...BLUEPRINT_OVERRIDES,
    })
    // blueprint always ships, so its pins reach the root even on the registry.
    expect(rootManifest({}).pnpm?.overrides).toEqual(BLUEPRINT_OVERRIDES)
  })

  it('resolves from the root, not from the package that declares it', () => {
    const fromApi = turystackSpecs(
      resolve(TARGET, 'apps/api'),
      ROOT,
      [
        '@turystack/nestjs-access',
      ],
      false,
    )

    expect(fromApi['@turystack/nestjs-access']).toBe(
      'file:../../../../turystack/nestjs-access',
    )
    expect(
      turystackOverrides(TARGET, ROOT, false)['@turystack/nestjs-access'],
    ).toBe('file:../../turystack/nestjs-access')
  })
})

describe('where a project takes its Turystack packages from', () => {
  const checkout = mkdtempSync(join(tmpdir(), 'turystack-checkout-'))

  beforeAll(() => {
    mkdirSync(join(checkout, 'nestjs-server'))
    writeFileSync(join(checkout, 'nestjs-server/package.json'), '{}')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  afterAll(() => {
    rmSync(checkout, {
      force: true,
      recursive: true,
    })
  })

  it('takes the published packages when no checkout is asked for', async () => {
    vi.stubEnv('TURYSTACK_LOCAL_ROOT', '')

    expect(await resolvePackageSource('nestjs-server/package.json')).toEqual({
      registry: true,
    })
  })

  it('links the checkout --local-root names', async () => {
    vi.stubEnv('TURYSTACK_LOCAL_ROOT', '')

    expect(
      await resolvePackageSource('nestjs-server/package.json', checkout),
    ).toEqual({
      localRoot: checkout,
      registry: false,
    })
  })

  it('links the checkout TURYSTACK_LOCAL_ROOT names', async () => {
    vi.stubEnv('TURYSTACK_LOCAL_ROOT', checkout)

    expect(await resolvePackageSource('nestjs-server/package.json')).toEqual({
      localRoot: checkout,
      registry: false,
    })
  })

  it('refuses a checkout that was asked for but is not a Turystack root', async () => {
    vi.stubEnv('TURYSTACK_LOCAL_ROOT', '')

    await expect(
      resolvePackageSource('nestjs-server/package.json', '/nowhere'),
    ).rejects.toThrow('Not a Turystack source root')
  })
})
