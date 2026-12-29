import { mkdir, mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { exists, writeFiles } from '../../../workspace/fs.js'
import { generateWebI18nFiles } from '../../create/templates/i18n.js'
import {
  addDomainNamespace,
  assertNoProjectNamed,
  runAddDomain,
} from './add-domain.js'

async function webApp(): Promise<string> {
  const app = await mkdtemp(resolve(tmpdir(), 'turystack-add-domain-'))

  await writeFiles(
    app,
    generateWebI18nFiles({
      baseLocale: 'en',
      domains: [],
      kind: 'audience',
      locales: [
        'en',
        'pt-br',
      ],
    }),
  )

  return app
}

describe('addDomainNamespace', () => {
  it('writes the namespace in every locale, the base as the contract', async () => {
    const app = await webApp()

    expect(await addDomainNamespace(app, 'billing')).toBe(true)

    expect(
      await readFile(resolve(app, 'src/i18n/en/billing/index.ts'), 'utf8'),
    ).toContain('} as const')
    expect(
      await readFile(resolve(app, 'src/i18n/pt-br/billing/index.ts'), 'utf8'),
    ).toContain("import type en from '../../en/billing/index.js'")
  })

  it('registers it in each locale barrel, above the markers', async () => {
    const app = await webApp()

    await addDomainNamespace(app, 'order-item')

    for (const locale of [
      'en',
      'pt-br',
    ]) {
      const barrel = await readFile(
        resolve(app, `src/i18n/${locale}/index.ts`),
        'utf8',
      )

      // The namespace is the catalogue's snake_case prefix: `order_item.*`.
      expect(barrel).toContain(
        "import orderItem from './order_item/index.js'\n// turystack:i18n-imports\n\nexport default",
      )
      expect(barrel).toContain(
        "  'order_item': orderItem,\n  // turystack:i18n-namespaces",
      )
    }
  })

  it('registers once when it runs twice', async () => {
    const app = await webApp()

    await addDomainNamespace(app, 'billing')
    await addDomainNamespace(app, 'billing')

    const barrel = await readFile(resolve(app, 'src/i18n/en/index.ts'), 'utf8')

    expect(barrel.match(/import billing from/gu)).toHaveLength(1)
    expect(barrel.match(/^ {2}billing,$/gmu)).toHaveLength(1)
  })

  it('leaves an app without src/i18n alone', async () => {
    const app = await mkdtemp(resolve(tmpdir(), 'turystack-add-domain-'))

    expect(await addDomainNamespace(app, 'billing')).toBe(false)
    expect(await exists(resolve(app, 'src/i18n'))).toBe(false)
  })
})

describe('the namespace a domain is born with', () => {
  /**
   * Every module raises `<domain>.not_found`, so its words exist from the
   * first day — in each locale, not in the API's English.
   */
  it('words <domain>.not_found in every locale', async () => {
    const app = await webApp()

    await addDomainNamespace(app, 'orders')

    expect(
      await readFile(resolve(app, 'src/i18n/en/orders/index.ts'), 'utf8'),
    ).toContain("not_found: 'This item no longer exists.'")
    expect(
      await readFile(resolve(app, 'src/i18n/pt-br/orders/index.ts'), 'utf8'),
    ).toContain("not_found: 'Este item não existe mais.'")
  })
})

async function workspace(): Promise<string> {
  const root = await mkdtemp(resolve(tmpdir(), 'turystack-add-domain-ws-'))

  await writeFiles(root, {
    'package.json': '{ "name": "acme" }\n',
    'pnpm-workspace.yaml': "packages:\n  - 'apps/*'\n",
  })

  for (const name of [
    'console',
    'partner',
  ]) {
    await writeFiles(
      resolve(root, 'apps', name),
      generateWebI18nFiles({
        baseLocale: 'en',
        domains: [],
        kind: 'audience',
        locales: [
          'en',
          'pt-br',
        ],
      }),
    )
  }

  return root
}

describe('assertNoProjectNamed', () => {
  it('refuses a domain named like an app or a package, and accepts a free name', async () => {
    const root = await mkdtemp(resolve(tmpdir(), 'add-domain-names-'))

    await mkdir(resolve(root, 'apps/console'), {
      recursive: true,
    })
    await mkdir(resolve(root, 'packages/console'), {
      recursive: true,
    })
    await mkdir(resolve(root, 'packages/theme'), {
      recursive: true,
    })

    await expect(assertNoProjectNamed(root, 'console')).rejects.toThrow(
      "apps/console and packages/console already exist: a domain named console would share its CI jobs' names (Unit Tests · console) — pick another name.",
    )
    await expect(assertNoProjectNamed(root, 'theme')).rejects.toThrow(
      'packages/theme already exists',
    )
    await expect(assertNoProjectNamed(root, 'order')).resolves.toBeUndefined()
  })
})

describe('runAddDomain', () => {
  /**
   * A marker missing from the last app used to fail after the package and the
   * first app's namespace were written; the next run then stopped at "not
   * empty". Everything is checked first, so a failure writes nothing.
   */
  it('writes nothing, and names every missing marker, when one app lost its marker', async () => {
    const root = await workspace()
    const barrel = resolve(root, 'apps/partner/src/i18n/pt-br/index.ts')

    await writeFile(
      barrel,
      (await readFile(barrel, 'utf8')).replace(
        '  // turystack:i18n-namespaces\n',
        '',
      ),
    )

    const before = await readdir(resolve(root, 'apps/console/src/i18n/en'))
    const refusal = await runAddDomain({
      entity: 'order',
      idPrefix: 'ord',
      install: false,
      name: 'orders',
      workingDirectory: root,
    }).catch((error: unknown) => error)

    expect(refusal).toBeInstanceOf(Error)
    expect((refusal as Error).message).toContain('Nothing was written')
    expect((refusal as Error).message).toContain(
      `${barrel}: // turystack:i18n-namespaces`,
    )
    // The domain's tests run in CI only once the pipeline names it.
    expect((refusal as Error).message).toContain(
      `${resolve(root, 'pipeline/pipeline.ts')}: file not found`,
    )
    expect(await exists(resolve(root, 'domains/orders'))).toBe(false)
    expect(await readdir(resolve(root, 'apps/console/src/i18n/en'))).toEqual(
      before,
    )
  })

  it.each([
    'app',
    'validation',
    'oauth',
    'database',
    'i18n',
  ])('refuses %j, a namespace the CLI writes itself', async (name) => {
    const root = await workspace()

    await expect(
      runAddDomain({
        entity: 'order',
        idPrefix: 'ord',
        install: false,
        name,
        workingDirectory: root,
      }),
    ).rejects.toThrow('reserved')
    expect(await exists(resolve(root, `domains/${name}`))).toBe(false)
  })

  /**
   * A library's codes read from the namespace named by their prefix (ERR-9):
   * a domain of the same name would share it, and `rate-limit` is the
   * kebab-case spelling of `rate_limit`.
   */
  it.each([
    'http',
    'email',
    'lock',
    'rate-limit',
    'social-auth',
    'storage',
    'idempotency',
    'resilience',
  ])('refuses %j, the prefix a library gives its error codes', async (name) => {
    const root = await workspace()

    await expect(
      runAddDomain({
        entity: 'order',
        idPrefix: 'ord',
        install: false,
        name,
        workingDirectory: root,
      }),
    ).rejects.toThrow('reserved')
    expect(await exists(resolve(root, `domains/${name}`))).toBe(false)
  })

  it('refuses the name of the package of what crosses domains', async () => {
    await expect(
      runAddDomain({
        entity: 'order',
        idPrefix: 'ord',
        install: false,
        name: 'orchestration',
        workingDirectory: await workspace(),
      }),
    ).rejects.toThrow('turystack add flow')
  })

  it('refuses an entity name that is not kebab-case, before writing anything', async () => {
    const root = await workspace()

    await expect(
      runAddDomain({
        entity: 'OrderLine',
        idPrefix: 'orl',
        install: false,
        name: 'orders',
        workingDirectory: root,
      }),
    ).rejects.toThrow('Entity name must be kebab-case')
    expect(await exists(resolve(root, 'domains/orders'))).toBe(false)
  })

  it('refuses a domain whose prefix names no code and no --code, before writing anything', async () => {
    const root = await workspace()

    await expect(
      runAddDomain({
        entity: 'transfer',
        idPrefix: 'trf',
        install: false,
        name: 'data-transfer',
        workingDirectory: root,
      }),
    ).rejects.toThrow('The domain needs --code <abc>: the rule id prefix DT')
    expect(await exists(resolve(root, 'domains/data-transfer'))).toBe(false)
  })

  it('refuses a malformed, reserved or taken code, leaving package.json as it was', async () => {
    const root = await workspace()
    const manifest = resolve(root, 'package.json')

    await writeFile(
      manifest,
      '{ "name": "acme", "turystack": { "domainCodes": { "iam": "iam" } } }\n',
    )

    for (const [code, message] of [
      [
        'DTX',
        'three lowercase letters',
      ],
      [
        'ntf',
        'reserved for the library consumer notifications/',
      ],
      [
        'iam',
        'already gives it to the domain iam',
      ],
    ] as const) {
      await expect(
        runAddDomain({
          code,
          entity: 'transfer',
          idPrefix: 'trf',
          install: false,
          name: 'data-transfer',
          workingDirectory: root,
        }),
      ).rejects.toThrow(message)
    }

    expect(await exists(resolve(root, 'domains/data-transfer'))).toBe(false)
    expect(await readFile(manifest, 'utf8')).toBe(
      '{ "name": "acme", "turystack": { "domainCodes": { "iam": "iam" } } }\n',
    )
  })

  it('writes nothing when the solution tsconfig the package is registered in is missing', async () => {
    const root = await workspace()

    const refusal = await runAddDomain({
      entity: 'order',
      idPrefix: 'ord',
      install: false,
      name: 'orders',
      workingDirectory: root,
    }).catch((error: unknown) => error)

    expect((refusal as Error).message).toContain(
      `${resolve(root, 'tsconfig.json')}: not found or not JSON`,
    )
    expect(await exists(resolve(root, 'domains/orders'))).toBe(false)
  })
})
