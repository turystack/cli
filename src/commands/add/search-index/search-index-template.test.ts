import { execFile } from 'node:child_process'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import process from 'node:process'
import { promisify } from 'node:util'

import { describe, expect, it } from 'vitest'

import { databaseSchemaOf } from '../../../workspace/database-schema.js'
import { writeFiles } from '../../../workspace/fs.js'
import { featuresOf } from '../../create/questions/features.js'
import { generateDatabaseFiles } from '../../create/templates/database.js'
import {
  indexName,
  readTableColumns,
  renderIndexFile,
  renderIndexTemplate,
  renderIndexTest,
  renderMigrationScript,
  renderSearchDocsPage,
  shapeIndex,
  templateShape,
} from './search-index-template.js'

const SCHEMA = databaseSchemaOf(
  generateDatabaseFiles({
    baseLocale: 'en',
    databaseName: 'acme',
    dependencies: {},
    devDependencies: {},
    features: featuresOf({
      tenancy: 'workspaces',
    }),
    project: 'acme',
    scope: '@acme',
  }),
)

/** A table the way Biome leaves it: every chain and option object broken up. */
const FORMATTED = `export const databaseSchema = defineDatabaseSchema((schema) => ({
  product: schema.table(
    {
      product_id: schema.id('prd'),
      organization_id: schema.idRef('org').notNull(),
      name: schema.text().notNull(),
      description: schema.text(),
      status: schema.text().notNull().default('draft'),
      price_cents: schema.integer().notNull(),
      created_at: schema
        .timestamp({
          withTimezone: true,
        })
        .notNull()
        .defaultNow(),
      created_by: schema.text(),
    },
    (table) => [
      schema.index('product_name_idx').on(table.name),
    ],
  ),
}))
`

describe('indexName', () => {
  it('names the index like its table, from either spelling', () => {
    expect(indexName('order_item')).toBe('order_item')
    expect(indexName('order-item')).toBe('order_item')
  })

  it.each([
    'Product',
    '1product',
    'product_',
    'a'.repeat(64),
  ])('refuses %j', (raw) => {
    expect(() => indexName(raw)).toThrow('lower snake_case')
  })
})

describe('readTableColumns', () => {
  it('reads a table of the schema create writes', () => {
    const columns = readTableColumns(SCHEMA, 'iam_workspace')

    expect(columns?.map((column) => column.name)).toEqual([
      'workspace_id',
      'organization_id',
      'name',
      'slug',
      'is_default',
      'created_at',
      'updated_at',
      'deleted_at',
      'created_by',
      'updated_by',
      'deleted_by',
    ])
    expect(columns?.find((column) => column.name === 'name')).toEqual({
      array: false,
      name: 'name',
      notNull: true,
      primaryKey: false,
      type: 'text',
    })
  })

  it('reads a chain Biome broke over several lines', () => {
    const columns = readTableColumns(FORMATTED, 'product')

    expect(columns?.find((column) => column.name === 'created_at')).toEqual({
      array: false,
      name: 'created_at',
      notNull: true,
      primaryKey: false,
      type: 'timestamp',
    })
    expect(columns?.find((column) => column.name === 'description')).toEqual({
      array: false,
      name: 'description',
      notNull: false,
      primaryKey: false,
      type: 'text',
    })
  })

  it('reads the prefix of a prefixed key and of the foreign keys', () => {
    const columns = readTableColumns(SCHEMA, 'iam_workspace')

    expect(columns?.find((column) => column.name === 'workspace_id')).toEqual({
      array: false,
      idPrefix: 'wks',
      name: 'workspace_id',
      notNull: true,
      primaryKey: true,
      type: 'id',
    })
    expect(
      columns?.find((column) => column.name === 'organization_id'),
    ).toEqual({
      array: false,
      idPrefix: 'org',
      name: 'organization_id',
      notNull: true,
      primaryKey: false,
      type: 'idRef',
    })
  })

  /** `iam_user` is also the head of `iam_user_social_identity`, and `user` a column prefix. */
  it('finds the table by its whole name', () => {
    expect(
      readTableColumns(SCHEMA, 'iam_user')?.some(
        (column) => column.name === 'provider',
      ),
    ).toBe(false)
    expect(readTableColumns(SCHEMA, 'product')).toBeUndefined()
  })
})

describe('shapeIndex', () => {
  it('searches the text columns, facets the status, leaves ids and audit out', () => {
    const shape = shapeIndex(
      'product',
      readTableColumns(FORMATTED, 'product') ?? [],
    )

    expect(shape.tenant).toBe('organization_id')
    expect(shape.id).toBe('product_id')
    expect(shape.fields).toEqual([
      {
        column: 'name',
        type: 'text',
      },
      {
        column: 'description',
        type: 'text',
      },
      {
        column: 'status',
        type: 'keyword',
      },
    ])
    expect(shape.document.map((column) => column.name)).toEqual([
      'product_id',
      'organization_id',
      'name',
      'description',
      'status',
    ])
  })

  it('refuses a table no tenant scopes (SRC-1)', () => {
    expect(() =>
      shapeIndex('iam_user', readTableColumns(SCHEMA, 'iam_user') ?? []),
    ).toThrow('no organization_id or workspace_id column')
  })

  it('refuses a table with nothing to search', () => {
    expect(() =>
      shapeIndex(
        'iam_membership',
        readTableColumns(SCHEMA, 'iam_membership') ?? [],
      ),
    ).toThrow('no text column to search')
  })
})

const TYPED = `export const databaseSchema = defineDatabaseSchema((schema) => ({
  note: schema.table(
    {
      note_id: schema.id('not'),
      organization_id: schema.idRef('org').notNull(),
      workspace_id: schema.idRef('wks').notNull(),
      title: schema.text().notNull(),
      tags: schema.text().array().notNull(),
      labels: schema
        .text()
        .array(),
    },
  ),
}))
`

describe('column typing', () => {
  const shape = () => shapeIndex('note', readTableColumns(TYPED, 'note') ?? [])

  it('types the key and the tenant by the prefix of their columns', () => {
    const source = renderIndexFile('note', shape(), 'simple')

    expect(source).toContain(
      "import { PrefixedIdSchema } from '@turystack/fields'\n",
    )
    expect(source).toContain("  note_id: PrefixedIdSchema('not'),\n")
    expect(source).toContain("  organization_id: PrefixedIdSchema('org'),\n")
    expect(source).toContain('  title: z.string(),\n')
    expect(source).not.toContain('uuid')
  })

  it('keeps a uuid column of a foreign format a uuid', () => {
    const legacy = `export const databaseSchema = defineDatabaseSchema((schema) => ({
  memo: schema.table(
    {
      memo_id: schema.uuid().primaryKey(),
      organization_id: schema.idRef('org').notNull(),
      title: schema.text().notNull(),
    },
  ),
}))
`
    const source = renderIndexFile(
      'memo',
      shapeIndex('memo', readTableColumns(legacy, 'memo') ?? []),
      'simple',
    )

    expect(source).toContain('  memo_id: z.uuid(),\n')
    expect(source).toContain("  organization_id: PrefixedIdSchema('org'),\n")
  })

  it('never searches an array column as text', () => {
    expect(
      readTableColumns(TYPED, 'note')?.find((c) => c.name === 'labels'),
    ).toMatchObject({
      array: true,
    })
    expect(shape().fields.map((field) => field.column)).toEqual([
      'title',
    ])
  })

  it('picks organization_id over workspace_id, and says so', () => {
    expect(shape().tenant).toBe('organization_id')
    expect(shape().tenantNote).toContain('workspace_id')
  })

  it('writes prefixed ids into the test, so the document parses', () => {
    const test = renderIndexTest('note', shape())

    expect(test).toMatch(/const TENANT = 'org_[0-9A-Za-z]{24}'/u)
    expect(test).toMatch(/const OTHER_TENANT = 'org_[0-9A-Za-z]{24}'/u)
    expect(test).toMatch(/sample\('not_[0-9A-Za-z]{24}', TENANT,/u)
    expect(test).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/u)
  })

  it('heads the file with the engine caveat (SRC-3)', () => {
    expect(renderIndexFile('note', shape(), 'simple')).toContain('SRC-3')
  })
})

describe('renderIndexFile', () => {
  it('declares the document and the index from the shape', () => {
    const source = renderIndexFile(
      'product',
      shapeIndex('product', readTableColumns(FORMATTED, 'product') ?? []),
      'pt-br',
    )

    expect(source).toContain(
      "export const productIndex = defineIndex('product', {",
    )
    expect(source).toContain('  description: z.string().nullable(),\n')
    expect(source).toContain("    status: 'keyword',\n")
    expect(source).toContain("  tenant: 'organization_id',\n")
    expect(source).toContain("  language: 'pt-br',\n")
    // The key is the default `<name>_id`, so it is not spelled out.
    expect(source).not.toContain('  id:')
  })

  it('imports packages only, so Node can load it without the build', () => {
    const source = renderIndexFile(
      'product',
      shapeIndex('product', readTableColumns(FORMATTED, 'product') ?? []),
      'simple',
    )

    expect(source).not.toContain("from '@/")
  })

  it('writes the test against the key it declared', () => {
    const test = renderIndexTest(
      'product',
      shapeIndex('product', readTableColumns(FORMATTED, 'product') ?? []),
    )

    expect(test).toContain(
      "import { createMemorySearchAdapter } from '@turystack/nestjs-search/memory'",
    )
    expect(test).toContain('page.data.map((hit) => hit.product_id)')
    // A write before the first reindex is search.index_missing.
    expect(test).toContain('await search.reindex(productIndex, [')
    expect(test).not.toContain('search.bulk(')
    expect(test).toContain("    status: 'active',\n")
  })
})

/** The stand-in library: `searchIndexSql`, statements named after the index. */
const STAND_IN =
  // biome-ignore lint/suspicious/noTemplateCurlyInString: the stand-in library is source text
  'export const searchIndexSql = (index) => [`ALTER TABLE "public"."${index.name}" ADD COLUMN "search_document" tsvector`, `CREATE INDEX "${index.name}_idx" ON "public"."${index.name}" USING gin ("search_document")`]\n'

const run = promisify(execFile)
/** Node runs `.ts` by stripping types from 22.18 on; earlier, nothing to prove. */
const stripsTypes = Boolean(
  (
    process.features as {
      typescript?: string
    }
  ).typescript,
)

/**
 * The migration script, run for real with Node against a stand-in library:
 * the CLI cannot import nestjs-search, so what it proves is the script's own
 * part — find the index, fill the custom migration drizzle-kit left, refuse
 * to write it twice.
 */
describe.runIf(stripsTypes)('the database:search-index script', () => {
  async function project(tableMigration = true): Promise<string> {
    const root = await mkdtemp(resolve(tmpdir(), 'turystack-search-script-'))

    if (tableMigration) {
      await writeFiles(root, {
        'packages/database/drizzle/0000_init.sql':
          'CREATE TABLE "order_item" (\n\t"order_item_id" text COLLATE "C" PRIMARY KEY NOT NULL\n);\n',
      })
    }

    await writeFiles(root, {
      'domains/catalog/node_modules/@turystack/nestjs-search/package.json': `${JSON.stringify(
        {
          exports: {
            './postgres': './postgres.js',
          },
          name: '@turystack/nestjs-search',
          type: 'module',
        },
      )}\n`,
      'domains/catalog/node_modules/@turystack/nestjs-search/postgres.js':
        STAND_IN,
      'domains/catalog/package.json': '{ "type": "module" }\n',
      'domains/catalog/scripts/search-index.ts': renderMigrationScript('@acme'),
      'domains/catalog/src/search/order-item.index.ts':
        "export const orderItemIndex: { name: string; tenant: string } = { name: 'order_item', tenant: 'organization_id' }\n",
      'packages/database/drizzle/0003_order_item_search.sql':
        '-- Custom SQL migration file, put your code below! --\n',
    })

    return root
  }

  it('fills the custom migration with the statements, between breakpoints', async () => {
    const root = await project()

    const { stdout } = await run(
      process.execPath,
      [
        'scripts/search-index.ts',
        'order_item',
      ],
      {
        cwd: resolve(root, 'domains/catalog'),
      },
    )

    expect(stdout).toContain(
      'packages/database/drizzle/0003_order_item_search.sql: 2 statements',
    )
    expect(
      await readFile(
        resolve(root, 'packages/database/drizzle/0003_order_item_search.sql'),
        'utf8',
      ),
    ).toBe(
      'ALTER TABLE "public"."order_item" ADD COLUMN "search_document" tsvector;\n--> statement-breakpoint\nCREATE INDEX "order_item_idx" ON "public"."order_item" USING gin ("search_document");\n',
    )
  })

  it('refuses to write a migration that is already written', async () => {
    const root = await project()
    const script = [
      'scripts/search-index.ts',
      'order_item',
    ]
    const workingDirectory = resolve(root, 'domains/catalog')

    await run(process.execPath, script, {
      cwd: workingDirectory,
    })

    const refusal = await run(process.execPath, script, {
      cwd: workingDirectory,
    }).catch((error: unknown) => error)

    expect(
      (
        refusal as {
          code: number
        }
      ).code,
    ).toBe(1)
    expect(
      (
        refusal as {
          stderr: string
        }
      ).stderr,
    ).toContain('order_item already has its search migration')
  })

  /**
   * The search migration alters the table, so it cannot come before the one
   * that creates it: drizzle-kit would order it first and the ALTER fails.
   */
  it('refuses before the table has its own migration', async () => {
    const root = await project(false)

    const refusal = await run(
      process.execPath,
      [
        'scripts/search-index.ts',
        'order_item',
      ],
      {
        cwd: resolve(root, 'domains/catalog'),
      },
    ).catch((error: unknown) => error)

    expect(
      (
        refusal as {
          code: number
        }
      ).code,
    ).toBe(1)
    expect(
      (
        refusal as {
          stderr: string
        }
      ).stderr,
    ).toContain('no migration creates the order_item table yet')
    expect(
      await readFile(
        resolve(root, 'packages/database/drizzle/0003_order_item_search.sql'),
        'utf8',
      ),
    ).toBe('-- Custom SQL migration file, put your code below! --\n')
  })

  it('refuses an index the domain does not declare', async () => {
    const root = await project()

    const refusal = await run(
      process.execPath,
      [
        'scripts/search-index.ts',
        'order-item',
      ],
      {
        cwd: resolve(root, 'domains/catalog'),
      },
    ).catch((error: unknown) => error)

    expect(
      (
        refusal as {
          stderr: string
        }
      ).stderr,
    ).toContain('Usage: database:search-index <index>')
  })
})

describe('the stub for a table not declared yet', () => {
  it("keys it by the prefix it was given, and the tenant by IAM's organization", () => {
    const source = renderIndexTemplate('order_item', 'simple', 'ori')

    expect(source).toContain("  order_item_id: PrefixedIdSchema('ori'),")
    expect(source).toContain("  organization_id: PrefixedIdSchema('org'),")
    expect(source).toContain("schema.id('ori')")
    expect(source).not.toContain('uuid')
  })

  it('writes its test and its page with ids of that prefix', () => {
    const shape = templateShape('order_item', 'ori')
    const test = renderIndexTest('order_item', shape)
    const page = renderSearchDocsPage('orders', 'order_item', shape, 'simple')

    expect(test).toMatch(/sample\('ori_[0-9A-Za-z]{24}', TENANT,/u)
    expect(test).toMatch(/const TENANT = 'org_[0-9A-Za-z]{24}'/u)
    expect(page).toMatch(/"order_item_id": "ori_[0-9A-Za-z]{24}"/u)
    expect(page).toMatch(/"organization_id": "org_[0-9A-Za-z]{24}"/u)
  })
})
