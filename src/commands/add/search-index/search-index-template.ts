import { DATABASE_SCHEMA } from '../../../workspace/database-schema.js'
import { sampleId } from '../../../workspace/id-prefix.js'
import { camelCase } from '../../../workspace/names.js'

// turystack-proof:pattern-data — this file emits source text, so the code it
// contains is data, not this project's own.

/** The column that scopes a row to a customer, in the order it is looked for. */
const TENANT_COLUMNS = [
  'organization_id',
  'workspace_id',
]

/** An index name reaches SQL and an engine as an identifier (`defineIndex`). */
const INDEX_NAME = /^[a-z][a-z0-9_]{0,62}$/u

/**
 * The index name from what was typed: `order-item` and `order_item` are the
 * same index, named like its table.
 */
export function indexName(raw: string): string {
  const name = raw.replaceAll('-', '_')

  const wellFormed = INDEX_NAME.test(name)
  const malformedOrTrailing = wellFormed ? name.endsWith('_') : true
  const invalid = malformedOrTrailing ? true : name.includes('__')

  if (invalid) {
    throw new Error(
      `Index name "${raw}": lower snake_case (or kebab-case), starting with a letter, at most 63 characters — the name of the table it searches`,
    )
  }

  return name
}

/** What every file of one index is named after. */
export function indexNames(name: string) {
  const file = name.replaceAll('_', '-')
  const camel = camelCase(file)

  return {
    document: `${camel}Document`,
    file,
    index: `${camel}Index`,
    name,
  }
}

export type TableColumn = {
  /** `.array()`: a list, never searched as text. */
  array: boolean
  /**
   * The prefix of a prefixed id: the table's own (`schema.id('ord')`) or the
   * one its foreign key holds (`schema.idRef('org')`).
   */
  idPrefix?: string
  name: string
  notNull: boolean
  primaryKey: boolean
  /** The schema builder's method: `id`, `idRef`, `text`, `integer`, … */
  type: string
}

/** The builder methods whose column holds a prefixed id. */
const PREFIXED_TYPES = new Set([
  'id',
  'idRef',
])

/**
 * The columns of one table in the project's schema, or `undefined` when no
 * file of it declares the table.
 *
 * The file is read as text rather than imported: the CLI runs before the
 * workspace is installed or built. It finds `<table>: schema.table(`, takes the
 * first object literal after it by matching braces, and reads each top-level
 * `<column>: schema.<type>(…)` in it — whether Biome left the chain on one line
 * or broke it over several.
 */
export function readTableColumns(
  source: string,
  table: string,
): TableColumn[] | undefined {
  const opening = new RegExp(
    `(^|[\\s{,])${table}\\s*:\\s*schema\\s*\\.\\s*table\\s*\\(`,
    'u',
  ).exec(source)

  if (!opening) {
    return undefined
  }

  const start = source.indexOf('{', opening.index + opening[0].length)

  if (start === -1) {
    return undefined
  }

  let depth = 0
  let end = -1

  for (let position = start; position < source.length; position += 1) {
    const character = source[position]

    if (character === '{') {
      depth += 1
    } else if (character === '}') {
      depth -= 1

      if (depth === 0) {
        end = position
        break
      }
    }
  }

  if (end === -1) {
    return undefined
  }

  // `writtenAt(schema)` is the timestamp every table repeats (`schema/columns.ts`).
  const block = source
    .slice(start + 1, end)
    .replaceAll(
      /\bwrittenAt\s*\(\s*schema\s*\)/gu,
      'schema.timestamp({ withTimezone: true }).notNull().defaultNow()',
    )
  const column =
    /(^|[\s,{])([a-z][a-z0-9_]*)\s*:\s*schema\s*\.\s*([a-zA-Z]+)\s*\(/gu
  const starts = [
    ...block.matchAll(column),
  ]

  return starts.map((match, position) => {
    const next = starts[position + 1]
    const chain = block.slice(match.index, next ? next.index : block.length)
    const type = match[3] ?? ''
    // `schema.id('ord')` is the key: primary and not null by itself.
    const ownKey = type === 'id'
    const prefix = PREFIXED_TYPES.has(type)
      ? /\(\s*'([a-z]{2,4})'\s*\)/u.exec(chain)?.[1]
      : undefined

    return {
      array: /\.\s*array\s*\(/u.test(chain),
      ...(prefix
        ? {
            idPrefix: prefix,
          }
        : {}),
      name: match[2] ?? '',
      notNull: ownKey ? true : /\.\s*notNull\s*\(/u.test(chain),
      primaryKey: ownKey ? true : /\.\s*primaryKey\s*\(/u.test(chain),
      type,
    }
  })
}

const TEXT_TYPES = new Set([
  'text',
  'varchar',
  'char',
])

/** A column never searched: ids, audit stamps, secrets. */
const LEFT_OUT = /(_id|_by|_hash|_token|_secret)$|^(password|secret)/u

/** Text that names a state rather than describing something: a facet. */
const KEYWORD =
  /^(status|kind|type|locale|time_zone|currency)$|_(status|kind|type|mode)$/u

export type IndexShape = {
  /** `<name>_id` when the table has it; otherwise its primary key. */
  id: string
  fields: {
    column: string
    type: 'keyword' | 'text'
  }[]
  /** The document's columns: key, tenant, fields. */
  document: TableColumn[]
  tenant: string
  /** Why this tenant, when the table had another candidate. */
  tenantNote?: string
}

/**
 * The index a table's columns suggest: the tenant column, the key, its text
 * columns as `text` fields and its status-like ones as `keyword`. A stub the
 * owner edits — boosts and the other field types are a modelling decision.
 */
export function shapeIndex(name: string, columns: TableColumn[]): IndexShape {
  const tenant = TENANT_COLUMNS.find((candidate) =>
    columns.some((column) => column.name === candidate),
  )

  if (!tenant) {
    throw new Error(
      `Table ${name} has no ${TENANT_COLUMNS.join(' or ')} column: every index is scoped by its tenant (SRC-1), so the table needs one first.`,
    )
  }

  const id =
    columns.find((column) => column.name === `${name}_id`) ??
    columns.find((column) => column.primaryKey)

  if (!id) {
    throw new Error(`Table ${name} has no ${name}_id and no primary key.`)
  }

  const fields = columns
    .filter((column) => {
      const textType = TEXT_TYPES.has(column.type)
      const ownColumn =
        textType &&
        !column.array &&
        column.name !== tenant &&
        column.name !== id.name

      if (!ownColumn) {
        return false
      }

      const leftOut = LEFT_OUT.test(column.name)

      return !leftOut
    })
    .map((column) => {
      const keyword = KEYWORD.test(column.name)

      return {
        column: column.name,
        type: keyword ? ('keyword' as const) : ('text' as const),
      }
    })
  const hasTextField = fields.some((field) => field.type === 'text')

  if (!hasTextField) {
    throw new Error(
      `Table ${name} has no text column to search: an index needs at least one text field.`,
    )
  }

  const declared = new Set([
    id.name,
    tenant,
    ...fields.map((field) => field.column),
  ])

  const others = TENANT_COLUMNS.filter((candidate) => {
    if (candidate === tenant) {
      return false
    }

    return columns.some((column) => column.name === candidate)
  })

  return {
    document: columns.filter((column) => declared.has(column.name)),
    fields,
    id: id.name,
    tenant,
    ...(others.length > 0
      ? {
          tenantNote: `${tenant}, not ${others.join(', ')}: the organization is the scope every token carries; a workspace index needs the tenant changed by hand`,
        }
      : {}),
  }
}

/**
 * The shape `renderIndexTemplate` declares, for the test written beside it:
 * the key is the table's `schema.id(idPrefix)`, the tenant IAM's
 * organization. With no prefix — an index already declared, whose table is
 * not found — the key is plain text.
 */
export function templateShape(name: string, idPrefix?: string): IndexShape {
  const column = (
    columnName: string,
    type: string,
    prefix?: string,
  ): TableColumn => ({
    array: false,
    ...(prefix
      ? {
          idPrefix: prefix,
        }
      : {}),
    name: columnName,
    notNull: true,
    primaryKey: columnName === `${name}_id`,
    type,
  })

  return {
    document: [
      idPrefix
        ? column(`${name}_id`, 'id', idPrefix)
        : column(`${name}_id`, 'text'),
      column('organization_id', 'idRef', 'org'),
      column('name', 'text'),
    ],
    fields: [
      {
        column: 'name',
        type: 'text',
      },
    ],
    id: `${name}_id`,
    tenant: 'organization_id',
  }
}

/** Object keys in the order Biome's `useSortedKeys` asks for. */
function byName<
  T extends {
    name: string
  },
>(entries: readonly T[]): T[] {
  return [
    ...entries,
  ].sort((left, right) => left.name.localeCompare(right.name))
}

const NUMBER_TYPES = new Set([
  'bigint',
  'doublePrecision',
  'integer',
  'numeric',
  'real',
  'serial',
  'smallint',
])

/** The zod type the table builder's column implies. */
function zodBaseOf(column: TableColumn): string {
  if (column.idPrefix) {
    return `PrefixedIdSchema('${column.idPrefix}')`
  }

  if (column.type === 'uuid') {
    return 'z.uuid()'
  }

  const numeric = NUMBER_TYPES.has(column.type)

  if (numeric) {
    return 'z.number()'
  }

  return column.type === 'boolean' ? 'z.boolean()' : 'z.string()'
}

function zodOf(column: TableColumn): string {
  const base = zodBaseOf(column)

  return column.notNull || column.primaryKey ? base : `${base}.nullable()`
}

/**
 * The file's header: what the generator chose and what it did not write.
 * Kept in the file — it is written as it is, not through comment stripping.
 */
const ENGINE_CAVEAT = `// Generated by \`turystack add search-index\` for the postgres adapter: the
// index is two generated columns on the table, kept current by the database.
// On opensearch or elasticsearch the documents are written by an indexing
// worker (SRC-3), which this generator does not write.
`

export type IndexLanguage = 'pt-br' | 'simple'

/** The `defineIndex` of a table whose columns were read. */
export function renderIndexFile(
  name: string,
  shape: IndexShape,
  language: IndexLanguage,
): string {
  const names = indexNames(name)
  const fields = [
    ...shape.fields,
  ].sort((left, right) => left.column.localeCompare(right.column))
  const prefixed = shape.document.some((column) => column.idPrefix)

  return `${ENGINE_CAVEAT}
${prefixed ? "import { PrefixedIdSchema } from '@turystack/fields'\n" : ''}import { defineIndex } from '@turystack/nestjs-search'
import { z } from 'zod'

export const ${names.document} = z.object({
${byName(shape.document)
  .map((column) => `  ${column.name}: ${zodOf(column)},`)
  .join('\n')}
})

export const ${names.index} = defineIndex('${name}', {
  fields: {
${fields.map((field) => `    ${field.column}: '${field.type}',`).join('\n')}
  },
${shape.id === `${name}_id` ? '' : `  id: '${shape.id}',\n`}  language: '${language}',
  schema: ${names.document},
  tenant: '${shape.tenant}',
})
`
}

/**
 * The `defineIndex` of a table the CLI could not find: a working stub whose
 * comments say what to replace. Written as it is — the comments are the
 * instructions, so the generated-file comment stripping must not reach it.
 */
export function renderIndexTemplate(
  name: string,
  language: IndexLanguage,
  idPrefix: string,
): string {
  const names = indexNames(name)

  return `${ENGINE_CAVEAT}
import { PrefixedIdSchema } from '@turystack/fields'
import { defineIndex } from '@turystack/nestjs-search'
import { z } from 'zod'

// The table "${name}" was not found in ${DATABASE_SCHEMA}.
// Declare the indexed document below: the key, the tenant column and every
// field the index declares, named exactly like the table's columns. Its key
// is the table's schema.id('${idPrefix}').
export const ${names.document} = z.object({
${byName([
  {
    line: "  // Replace with the table's text columns.\n  name: z.string(),",
    name: 'name',
  },
  {
    line: `  ${name}_id: PrefixedIdSchema('${idPrefix}'),`,
    name: `${name}_id`,
  },
  {
    line: "  organization_id: PrefixedIdSchema('org'),",
    name: 'organization_id',
  },
])
  .map((entry) => entry.line)
  .join('\n')}
})

export const ${names.index} = defineIndex('${name}', {
  // text (with an optional boost), keyword, number, date, boolean.
  fields: {
    name: 'text',
  },
  language: '${language}',
  schema: ${names.document},
  // The column that scopes a row to its organization (SRC-1).
  tenant: 'organization_id',
})
`
}

/**
 * A key or tenant value its column parses: a prefixed id for
 * `schema.id`/`schema.idRef`, a UUIDv7 for a \`uuid\` column — which also
 * fits a text one. `serial` tells the values apart.
 */
function sampleKey(column: TableColumn | undefined, serial: number): string {
  if (column?.idPrefix) {
    return sampleId(column.idPrefix, serial)
  }

  return `0190a000-0000-7000-8000-${serial.toString(16).padStart(12, '0')}`
}

/** A value of the right shape for each document column, in the test. */
function sampleValue(
  column: TableColumn,
  shape: IndexShape,
  text: string,
): string {
  if (column.name === shape.id) {
    return 'id'
  }

  if (column.name === shape.tenant) {
    return 'tenant'
  }

  const field = shape.fields.find((entry) => entry.column === column.name)

  return field?.type === 'keyword' ? `'active'` : text
}

/**
 * The index's contract test, on the memory adapter: PostgreSQL's semantics in
 * process. It proves the declaration boots, a term finds its document, and a
 * tenant never sees another's — the three things a stub must keep true.
 */
export function renderIndexTest(name: string, shape: IndexShape): string {
  const names = indexNames(name)
  const key = shape.document.find((column) => column.name === shape.id)
  const tenant = shape.document.find((column) => column.name === shape.tenant)
  const numericKey = key ? NUMBER_TYPES.has(key.type) : false
  const ids = numericKey
    ? [
        '1',
        '2',
        '3',
      ]
    : [
        10,
        11,
        12,
      ].map((serial) => `'${sampleKey(key, serial)}'`)

  return `import {
  SearchService,
  SearchTenantRequiredError,
} from '@turystack/nestjs-search'
import { createMemorySearchAdapter } from '@turystack/nestjs-search/memory'
import { describe, expect, it } from 'vitest'

import { ${names.index} } from '@/search/${names.file}.index.js'

const TENANT = '${sampleKey(tenant, 1)}'
const OTHER_TENANT = '${sampleKey(tenant, 2)}'

function sample(id: ${numericKey ? 'number' : 'string'}, tenant: string, text: string) {
  return {
${byName(shape.document)
  .map((column) => `    ${column.name}: ${sampleValue(column, shape, 'text')},`)
  .join('\n')}
  }
}

async function seeded(): Promise<SearchService> {
  const search = new SearchService(createMemorySearchAdapter(), {
    indexes: [
      ${names.index},
    ],
  })

  // The first reindex creates the index; a write before it is
  // search.index_missing, on memory as on an engine.
  await search.reindex(${names.index}, [
    [
      sample(${ids[0]}, TENANT, 'lighthouse keeper'),
      sample(${ids[1]}, TENANT, 'harbour master'),
      sample(${ids[2]}, OTHER_TENANT, 'lighthouse keeper'),
    ],
  ])

  return search
}

describe('${names.index}', () => {
  it('finds a document by its text, within its tenant only', async () => {
    const search = await seeded()
    const page = await search.query(${names.index}, {
      search: 'lighthouse',
      tenant: TENANT,
    })

    expect(page.data.map((hit) => hit.${shape.id})).toEqual([
      ${ids[0]},
    ])
  })

  it('refuses a query without a tenant', async () => {
    const search = await seeded()

    await expect(
      search.query(${names.index}, {
        search: 'lighthouse',
        tenant: undefined,
      }),
    ).rejects.toThrow(SearchTenantRequiredError)
  })
})
`
}

/** The domain's script that writes an index's PostgreSQL migration. */
export const MIGRATION_SCRIPT = 'scripts/search-index.ts'

/**
 * The script behind `pnpm --filter <domain> database:search-index <name>`.
 *
 * The migration is written by the project, not by the CLI, for two reasons.
 * Its SQL is `searchIndexSql(index)`, computed by the library from the
 * declaration the owner edits — the CLI cannot import the library, and a copy
 * of the function here would drift from it. And it alters the table, so it
 * must come after the migration that creates the table, which may not exist
 * yet when the index is declared.
 *
 * It runs on Node's type stripping: the index file imports packages only,
 * never `@/`, so Node resolves it without the build.
 */
export function renderMigrationScript(scope: string): string {
  return `import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'

import { searchIndexSql } from '@turystack/nestjs-search/postgres'

const name = process.argv[2] ?? ''

if (!/^[a-z][a-z0-9_]*$/u.test(name)) {
  throw new Error('Usage: database:search-index <index>, the index name (product)')
}

const file = resolve(
  import.meta.dirname,
  \`../src/search/\${name.replaceAll('_', '-')}.index.ts\`,
)
const declared: Record<string, unknown> = await import(file)
const index = Object.values(declared).find(
  (value) =>
    typeof value === 'object' &&
    value !== null &&
    'tenant' in value &&
    'name' in value &&
    value.name === name,
)

if (!index) {
  throw new Error(\`\${file} exports no defineIndex('\${name}', …)\`)
}

const root = resolve(import.meta.dirname, '../../..')
const drizzle = resolve(root, 'packages/database/drizzle')
const tag = new RegExp(\`^\\\\d+_\${name}_search\\\\.sql$\`, 'u')
const migrations = () =>
  existsSync(drizzle)
    ? readdirSync(drizzle)
        .filter((entry) => tag.test(entry))
        .sort()
    : []
const isEmpty = (entry: string) =>
  readFileSync(resolve(drizzle, entry), 'utf8')
    .split('\\n')
    .every((line) => line.trim() === '' || line.trim().startsWith('--'))

// The search migration alters the table: it cannot come before the one that
// creates it.
const creates = new RegExp(
  \`CREATE TABLE (IF NOT EXISTS )?("[a-z0-9_]+"\\\\.)?"\${name}"\`,
  'u',
)
const tableMigrated =
  existsSync(drizzle) &&
  readdirSync(drizzle)
    .filter((entry) => entry.endsWith('.sql') && !tag.test(entry))
    .some((entry) => creates.test(readFileSync(resolve(drizzle, entry), 'utf8')))

if (!tableMigrated) {
  throw new Error(
    \`no migration creates the \${name} table yet: run pnpm database:generate first — the search migration alters the table, so it comes after\`,
  )
}

if (migrations().some((entry) => !isEmpty(entry))) {
  throw new Error(
    \`\${name} already has its search migration. A field change is a new one: dropSearchIndexSql, then searchIndexSql.\`,
  )
}

if (migrations().length === 0) {
  execFileSync(
    'pnpm',
    [
      '--filter',
      '${scope}/database',
      'exec',
      'drizzle-kit',
      'generate',
      '--custom',
      \`--name=\${name}_search\`,
    ],
    {
      workingDirectory: root,
      stdio: 'inherit',
    },
  )
}

const target = migrations().at(-1)

if (!target) {
  throw new Error(\`drizzle-kit wrote no \${name}_search migration\`)
}

const statements = searchIndexSql(index as Parameters<typeof searchIndexSql>[0])

writeFileSync(
  resolve(drizzle, target),
  \`\${statements.join(';\\n--> statement-breakpoint\\n')};\\n\`,
  'utf8',
)
process.stdout.write(\`packages/database/drizzle/\${target}: \${statements.length} statements\\n\`)
`
}

/** `Product search`, `Order item search` — the page title (blueprint-skill). */
export function searchDocsTitle(name: string): string {
  const words = name.split('_').join(' ')

  return `${words[0]?.toUpperCase() ?? ''}${words.slice(1)} search`
}

/** One indexed document, for the page's Exemplo. */
function exampleDocument(shape: IndexShape): Record<string, string> {
  return Object.fromEntries(
    shape.document.map((column) => {
      if (column.name === shape.id) {
        return [
          column.name,
          sampleKey(column, 10),
        ]
      }

      if (column.name === shape.tenant) {
        return [
          column.name,
          sampleKey(column, 1),
        ]
      }

      const field = shape.fields.find((entry) => entry.column === column.name)

      return [
        column.name,
        field?.type === 'keyword' ? 'active' : 'Exemplo de texto',
      ]
    }),
  )
}

/**
 * The index's Data Modelling page (blueprint-skill › `<index>-search.mdx`):
 * Campos · Escopo · Escrita · Exemplo, from the shape the CLI declared. The
 * intro — what a person finds with it, on which screen — is the owner's, so
 * the page is born `unfilled`.
 */
export function renderSearchDocsPage(
  domain: string,
  name: string,
  shape: IndexShape,
  language: IndexLanguage,
): string {
  const boostOf = (type: string) => (type === 'text' ? '1' : '—')
  const purposeOf = (type: string) =>
    type === 'text' ? 'Buscado pelo termo.' : 'Filtro, ordenação e facet.'

  return `---
title: ${searchDocsTitle(name)}
description: "Busca de texto livre sobre ${name}. Dona: ${domain}."
---

{/* turystack:unfilled */}

Uma busca por texto livre sobre [\`${name}\`](/data-modelling/${domain}/${name}).
O que uma pessoa encontra com ela, e em que tela, fica a preencher.

## Campos

| Campo | Tipo | Boost | Para que serve |
|---|---|---|---|
${shape.fields.map((field) => `| \`${field.column}\` | \`${field.type}\` | ${boostOf(field.type)} | ${purposeOf(field.type)} |`).join('\n')}

## Escopo

- Tenant: \`${shape.tenant}\`, do escopo do token, nunca do corpo.
- Chave: \`${shape.id}\`.
- Idioma: \`${language}\`.

## Escrita

Colunas geradas no PostgreSQL (\`search_document\`, \`search_text\`), atualizadas
pelo banco na mesma transação da linha: não há handler. Num adapter de engine
(OpenSearch, Elasticsearch), um worker indexa (SRC-3).

## Exemplo

\`\`\`json
${JSON.stringify(exampleDocument(shape), null, 2)}
\`\`\`
`
}
