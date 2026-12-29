import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { databaseSchemaOf } from '../../../workspace/database-schema.js'
import { exists, writeFiles } from '../../../workspace/fs.js'
import { TURYSTACK_PACKAGES } from '../../../workspace/turystack.js'
import { DEFAULT_FEATURES } from '../../create/questions/features.js'
import { generateApiFiles } from '../../create/templates/api.js'
import { generateDatabaseFiles } from '../../create/templates/database.js'
import { generateDomainFiles } from '../domain/domain-template.js'
import { importsIdentifier, runAddSearchIndex } from './add-search-index.js'

const API = generateApiFiles({
  audiences: [
    'console',
  ],
  baseLocale: 'en',
  dependencies: {
    '@turystack/nestjs-config': '^1.1.0',
  },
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

const PRODUCT = `  product: schema.table(
    {
      product_id: schema.id('prd'),
      organization_id: schema.idRef('org').notNull(),
      name: schema.text().notNull(),
      description: schema.text(),
      status: schema.text().notNull().default('draft'),
      created_at: schema.timestamp({ withTimezone: true }).notNull().defaultNow(),
    },
  ),
`

/** The schema `create` writes, with a product table of the catalog domain. */
const SCHEMA = databaseSchemaOf(
  generateDatabaseFiles({
    baseLocale: 'en',
    databaseName: 'acme',
    dependencies: {},
    devDependencies: {},
    features: DEFAULT_FEATURES,
    project: 'acme',
    scope: '@acme',
  }),
).replace('  iam_user: schema.table(', `${PRODUCT}  iam_user: schema.table(`)

const APP_MODULE = 'apps/api/src/app.module.ts'
const SEARCH_MODULE = 'apps/api/src/modules/platform/search.module.ts'
const INDEX = 'domains/catalog/src/search/product.index.ts'

async function workspace(files: Record<string, string> = {}): Promise<string> {
  const root = await mkdtemp(resolve(tmpdir(), 'turystack-add-search-'))

  await writeFiles(root, {
    'package.json': '{ "name": "acme" }\n',
    'packages/database/src/schema/iam.ts': SCHEMA,
    'pnpm-workspace.yaml': "packages:\n  - 'apps/*'\n  - 'domains/*'\n",
    [APP_MODULE]: API['src/app.module.ts'] ?? '',
    'apps/api/package.json': API['package.json'] ?? '',
    'apps/api/tsconfig.build.json': API['tsconfig.build.json'] ?? '',
  })
  await writeFiles(
    resolve(root, 'domains/catalog'),
    generateDomainFiles({
      dependencies: {
        zod: '^4.4.3',
      },
      devDependencies: {},
      options: {
        entity: 'product',
        idPrefix: 'prd',
        install: false,
        name: 'catalog',
        workingDirectory: root,
      },
      scope: '@acme',
    }),
  )
  await writeFiles(root, files)

  return root
}

function add(root: string, name = 'product', idPrefix?: string) {
  return runAddSearchIndex({
    domain: 'catalog',
    ...(idPrefix
      ? {
          idPrefix,
        }
      : {}),
    install: false,
    name,
    workingDirectory: root,
  })
}

const read = (root: string, path: string) =>
  readFile(resolve(root, path), 'utf8')

describe('runAddSearchIndex', () => {
  it('declares the index from the table, tested on the memory adapter', async () => {
    const root = await workspace()

    await add(root)

    const index = await read(root, INDEX)

    expect(index).toContain(
      "export const productIndex = defineIndex('product', {",
    )
    expect(index).toContain("tenant: 'organization_id'")
    expect(index).toContain("name: 'text'")
    expect(index).toContain("status: 'keyword'")
    // The key and the tenant carry the prefixes the table declares.
    expect(index).toContain("  product_id: PrefixedIdSchema('prd'),")
    expect(index).toContain("  organization_id: PrefixedIdSchema('org'),")
    // No web app ships pt-br first, so the index folds without stemming.
    expect(index).toContain("language: 'simple'")

    const test = await read(
      root,
      'domains/catalog/src/search/product.index.test.ts',
    )

    expect(test).toContain('createMemorySearchAdapter()')
    expect(test).toContain(
      "import { productIndex } from '@/search/product.index.js'",
    )
    expect(await read(root, 'domains/catalog/src/index.ts')).toContain(
      "export { productDocument, productIndex } from '@/search/product.index.js'",
    )
  }, 60_000)

  it('registers SearchModule on postgres and DATABASE_URL, with the index', async () => {
    const root = await workspace()

    await add(root)

    const module = await read(root, SEARCH_MODULE)

    expect(module).toContain('SearchModule.register((config) => ({')
    expect(module).toContain("adapter: 'postgres',")
    expect(module).toContain("url: config.get('DATABASE_URL'),")
    expect(module).toContain(
      '        productIndex,\n        // turystack:search-indexes\n',
    )
    expect(
      importsIdentifier(module, 'SearchModule', '@turystack/nestjs-search'),
    ).toBe(true)
    expect(importsIdentifier(module, 'productIndex', '@acme/catalog')).toBe(
      true,
    )
  }, 60_000)

  it('adds the library at the table version, and the domain to the API', async () => {
    const root = await workspace()

    await add(root)

    const api = JSON.parse(await read(root, 'apps/api/package.json')) as {
      dependencies: Record<string, string>
    }
    const domain = JSON.parse(
      await read(root, 'domains/catalog/package.json'),
    ) as {
      dependencies: Record<string, string>
      scripts: Record<string, string>
    }

    expect(api.dependencies['@turystack/nestjs-search']).toBe(
      `^${TURYSTACK_PACKAGES['@turystack/nestjs-search']?.version}`,
    )
    expect(api.dependencies['@acme/catalog']).toBe('workspace:*')
    expect(api.dependencies['@opentelemetry/api']).toBe('^1.9.0')
    // What the project already pinned stays pinned.
    expect(api.dependencies['@turystack/nestjs-config']).toBe('^1.1.0')
    expect(domain.dependencies['@turystack/nestjs-search']).toBe(
      `^${TURYSTACK_PACKAGES['@turystack/nestjs-search']?.version}`,
    )
    expect(domain.dependencies['@turystack/query-dsl']).toBe(
      `^${TURYSTACK_PACKAGES['@turystack/query-dsl']?.version}`,
    )
    expect(domain.dependencies['@nestjs/common']).toBe('^11.0.0')
    expect(domain.scripts['database:search-index']).toBe(
      'node scripts/search-index.ts',
    )
    expect(
      await exists(resolve(root, 'domains/catalog/scripts/search-index.ts')),
    ).toBe(true)
    expect(
      JSON.parse(await read(root, 'apps/api/tsconfig.build.json')).references,
    ).toContainEqual({
      path: '../../domains/catalog/tsconfig.build.json',
    })
  }, 60_000)

  it('registers once when it runs twice, and keeps the edited declaration', async () => {
    const root = await workspace()

    await add(root)

    const edited = (await read(root, INDEX)).replace(
      "name: 'text'",
      "name: { type: 'text', boost: 3 }",
    )

    await writeFile(resolve(root, INDEX), edited, 'utf8')
    await add(root)

    const module = await read(root, SEARCH_MODULE)
    const barrel = await read(root, 'domains/catalog/src/index.ts')
    const api = await read(root, 'apps/api/tsconfig.build.json')

    expect(module.match(/SearchModule\.register\(/gu)).toHaveLength(1)
    expect(module.match(/^\s*productIndex,$/gmu)).toHaveLength(1)
    expect(module.match(/import \{[^}]*\bSearchModule\b/gu)).toHaveLength(1)
    expect(module.match(/\bproductIndex\b/gu)).toHaveLength(2)
    expect(barrel.match(/productIndex/gu)).toHaveLength(1)
    expect(api.match(/domains\/catalog/gu)).toHaveLength(1)
    // Biome may re-wrap the owner's edit; the declaration itself is kept.
    expect(await read(root, INDEX)).toMatch(/boost: 3/u)
  }, 120_000)

  it('adds a second index to the registration the first one wrote', async () => {
    const root = await workspace({
      'packages/database/src/schema/iam.ts': SCHEMA.replace(
        '  iam_user: schema.table(',
        `${PRODUCT.replaceAll('product', 'brand').replace("'prd'", "'brd'")}  iam_user: schema.table(`,
      ),
    })

    await add(root)
    await add(root, 'brand')

    const module = await read(root, SEARCH_MODULE)

    expect(module.match(/SearchModule\.register\(/gu)).toHaveLength(1)
    expect(module).toMatch(
      /indexes: \[\n\s+productIndex,\n\s+brandIndex,\n\s+\/\/ turystack:search-indexes/u,
    )
    expect(importsIdentifier(module, 'brandIndex', '@acme/catalog')).toBe(true)
  }, 120_000)

  it('writes a commented template when the table is not in the schema', async () => {
    const root = await workspace()

    await add(root, 'order_item', 'ori')

    const index = await read(
      root,
      'domains/catalog/src/search/order-item.index.ts',
    )

    expect(index).toContain("  order_item_id: PrefixedIdSchema('ori'),")
    expect(index).not.toContain('uuid')

    expect(index).toContain(
      '// The table "order_item" was not found in packages/database/src/schema.',
    )
    expect(index).toContain(
      "export const orderItemIndex = defineIndex('order_item', {",
    )
    expect(
      await read(root, 'domains/catalog/src/search/order-item.index.test.ts'),
    ).toContain('page.data.map((hit) => hit.order_item_id)')
  }, 60_000)

  it('asks for --id-prefix before it writes a stub, and takes none from the name', async () => {
    const root = await workspace()
    const before = await read(root, APP_MODULE)

    const refusal = await add(root, 'order_item').catch(
      (error: unknown) => error,
    )

    expect((refusal as Error).message).toContain('Nothing was written')
    expect((refusal as Error).message).toContain(
      "the stub's key needs --id-prefix <abc>",
    )
    expect(
      await exists(
        resolve(root, 'domains/catalog/src/search/order-item.index.ts'),
      ),
    ).toBe(false)
    expect(await read(root, APP_MODULE)).toBe(before)
  })

  it('reads the prefix from the table, and refuses an --id-prefix that disagrees', async () => {
    const root = await workspace()

    const refusal = await add(root, 'product', 'pro').catch(
      (error: unknown) => error,
    )

    expect((refusal as Error).message).toContain(
      "--id-prefix pro disagrees with the key of product, product_id: schema.id('prd')",
    )
    expect(await exists(resolve(root, INDEX))).toBe(false)
  })

  it('writes nothing when the app module lost its marker', async () => {
    const source = (API['src/app.module.ts'] ?? '').replace(
      '    // turystack:modules\n',
      '',
    )
    const root = await workspace({
      [APP_MODULE]: source,
    })
    const before = await read(root, APP_MODULE)

    const refusal = await add(root).catch((error: unknown) => error)

    expect((refusal as Error).message).toContain('Nothing was written')
    expect((refusal as Error).message).toContain('// turystack:modules')
    expect(await exists(resolve(root, INDEX))).toBe(false)
    expect(await read(root, APP_MODULE)).toBe(before)
    expect(await read(root, 'domains/catalog/src/index.ts')).not.toContain(
      'productIndex',
    )
  })

  it('writes nothing for a domain that does not exist', async () => {
    const root = await workspace()
    const before = await read(root, APP_MODULE)

    const refusal = await runAddSearchIndex({
      domain: 'billing',
      install: false,
      name: 'product',
      workingDirectory: root,
    }).catch((error: unknown) => error)

    expect((refusal as Error).message).toContain(
      'run `turystack add domain billing` first',
    )
    expect(await exists(resolve(root, 'domains/billing'))).toBe(false)
    expect(await read(root, APP_MODULE)).toBe(before)
  })

  it('writes nothing for a table no tenant scopes', async () => {
    const root = await workspace()

    const refusal = await add(root, 'iam_user').catch((error: unknown) => error)

    expect((refusal as Error).message).toContain(
      'no organization_id or workspace_id column',
    )
    expect(await exists(resolve(root, 'domains/catalog/src/search'))).toBe(
      false,
    )
  })

  /**
   * The check used to look for the marker anywhere and the write for it at
   * its exact indent: a re-indented marker passed the check, the domain was
   * written, and the app module edit threw half-way.
   */
  it('registers above a re-indented marker', async () => {
    const root = await workspace()
    const module = await read(root, APP_MODULE)

    await writeFile(
      resolve(root, APP_MODULE),
      module.replace('    // turystack:modules', '\t\t// turystack:modules'),
      'utf8',
    )
    await add(root)

    expect(await read(root, APP_MODULE)).toMatch(
      /SearchPlatformModule,\n\s+\/\/ turystack:modules/u,
    )
  }, 60_000)

  it('writes nothing when the indexes marker sits outside the array', async () => {
    const root = await workspace()

    await add(root)

    const moved = (await read(root, SEARCH_MODULE))
      .replace('        // turystack:search-indexes\n', '')
      .replace('  imports: [', '  // turystack:search-indexes\n  imports: [')

    await writeFile(resolve(root, SEARCH_MODULE), moved, 'utf8')

    const refusal = await add(root, 'brand').catch((error: unknown) => error)

    expect((refusal as Error).message).toContain('Nothing was written')
    expect((refusal as Error).message).toContain('turystack:search-indexes')
    expect(
      await exists(resolve(root, 'domains/catalog/src/search/brand.index.ts')),
    ).toBe(false)
    expect(await read(root, SEARCH_MODULE)).toBe(moved)
  }, 60_000)

  /**
   * `productIndex,` anywhere in the file — a comment, another module's list —
   * read as "already registered", and the index was never added.
   */
  it('adds the index when its name appears outside the indexes array', async () => {
    const root = await workspace()

    await add(root)

    const module = await read(root, SEARCH_MODULE)

    await writeFile(
      resolve(root, SEARCH_MODULE),
      module.replace(
        '        productIndex,\n        // turystack:search-indexes',
        '        // turystack:search-indexes\n      ],\n      others: [\n        productIndex,',
      ),
      'utf8',
    )
    await add(root)

    expect(await read(root, SEARCH_MODULE)).toMatch(
      /indexes: \[\n\s+productIndex,\n\s+\/\/ turystack:search-indexes/u,
    )
  }, 60_000)

  it('says why the search pool is its own, once, in the README', async () => {
    const root = await workspace({
      'apps/api/README.md': API['README.md'] ?? '',
    })

    await add(root)
    await add(root)

    expect(
      (await read(root, 'apps/api/README.md')).match(/^## Search$/gmu),
    ).toHaveLength(1)
  }, 120_000)

  it('writes the Data Modelling page and lists it once', async () => {
    const meta = `import type { MetaRecord } from 'nextra'

const meta: MetaRecord = {
  product: 'Product',
  // turystack:entities — \`pnpm docs:new-entity\` insere cada tabela acima desta linha.
}

export default meta
`
    const root = await workspace({
      'blueprint/content/data-modelling/catalog/_meta.ts': meta,
    })

    await add(root)
    await add(root)

    const page = await read(
      root,
      'blueprint/content/data-modelling/catalog/product-search.mdx',
    )

    for (const section of [
      '## Campos',
      '## Escopo',
      '## Escrita',
      '## Exemplo',
    ]) {
      expect(page).toContain(section)
    }
    expect(page).toContain('title: Product search')
    expect(page).toContain('Dona: catalog.')
    expect(page).toContain('| `name` | `text` | 1 |')
    expect(page).toContain('| `status` | `keyword` | — |')
    expect(
      (
        await read(root, 'blueprint/content/data-modelling/catalog/_meta.ts')
      ).match(/'product-search': 'Product search',/gu),
    ).toHaveLength(1)
  }, 120_000)

  it('skips the docs page in a repository without blueprint', async () => {
    const root = await workspace()

    await add(root)

    expect(await exists(resolve(root, 'blueprint'))).toBe(false)
  }, 60_000)
})
