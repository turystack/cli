import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { note, outro } from '@clack/prompts'

import {
  APP_MODULE,
  apiModuleOf,
  MODULES_MARKER,
  registerModule,
  renderPlatformModule,
} from '../../../workspace/api-modules.js'
import { blueprintDirectory } from '../../../workspace/blueprint.js'
import {
  DATABASE_SCHEMA,
  readDatabaseSchema,
} from '../../../workspace/database-schema.js'
import {
  formatDirectory,
  resolveBiomeConfig,
} from '../../../workspace/format.js'
import {
  exists,
  readJson,
  writeFiles,
  writeJson,
} from '../../../workspace/fs.js'
import { readWorkspaceLocales } from '../../../workspace/locales.js'
import { containsLines } from '../../../workspace/markers.js'
import { validateName, workspaceScope } from '../../../workspace/names.js'
import {
  readWorkspaceName,
  requireWorkspaceRoot,
} from '../../../workspace/root.js'
import { installWorkspace } from '../../../workspace/run.js'
import { step } from '../../../workspace/status.js'
import {
  resolvePackageSource,
  turystackSpecs,
} from '../../../workspace/turystack.js'
import { API_NAME } from '../../create/create-workspace.js'
import {
  SEARCH_DEPENDENCIES,
  SEARCH_TURYSTACK,
} from '../../create/dependencies.js'
import {
  type IndexLanguage,
  type IndexShape,
  indexName,
  indexNames,
  MIGRATION_SCRIPT,
  readTableColumns,
  renderIndexFile,
  renderIndexTemplate,
  renderIndexTest,
  renderMigrationScript,
  renderSearchDocsPage,
  searchDocsTitle,
  shapeIndex,
  templateShape,
} from './search-index-template.js'
import type { AddSearchIndexOptions } from './types.js'

const CLI_DIRECTORY = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../..',
)

const LOCAL_ROOT_MARKER = 'nestjs-search/package.json'

const SEARCH_MODULE = apiModuleOf('platform', 'search')

/** The end of `SearchModule.register`'s `indexes`. */
export const INDEXES_MARKER = '// turystack:search-indexes'

const SEARCH_LIBRARY = '@turystack/nestjs-search'

/** What `add search-index` writes once: PostgreSQL, on the database the app has. */
function renderSearchModule(): string {
  return renderPlatformModule(
    'search',
    [
      `import { SearchModule } from '${SEARCH_LIBRARY}'`,
    ],
    `    SearchModule.register((config) => ({
      adapter: 'postgres',
      indexes: [
        ${INDEXES_MARKER}
      ],
      postgres: {
        url: config.get('DATABASE_URL'),
      },
    })),`,
  )
}

/** The API README's note on the pool, added once. */
const README_SECTION = `## Search

\`SearchModule\` (\`@turystack/nestjs-search\`) opens its own \`pg\` pool on
\`DATABASE_URL\`. Sharing \`DatabaseModule\`'s pool would need it as a provider:
\`register\`'s factory receives only the config, and nestjs-database reaches its
pool only through \`DatabaseService.raw\`. The indexes live in
\`domains/*/src/search\`; \`turystack add search-index\` adds one.
`

const MIGRATION_COMMAND = 'database:search-index'

type Manifest = {
  dependencies?: Record<string, string>
  scripts?: Record<string, string>
  [key: string]: unknown
}

function sorted(record: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(record).sort(([left], [right]) => left.localeCompare(right)),
  )
}

/**
 * Adds what the manifest lacks and keeps what it has: a version the project
 * pinned on purpose is not the CLI's to move.
 */
export async function addToManifest(
  path: string,
  dependencies: Record<string, string>,
  scripts: Record<string, string> = {},
): Promise<void> {
  const manifest = await readJson<Manifest>(path)
  const current = manifest.dependencies ?? {}
  const currentScripts = manifest.scripts ?? {}
  const addedScriptCount = Object.keys(scripts).length

  await writeJson(path, {
    ...manifest,
    dependencies: sorted({
      ...dependencies,
      ...current,
    }),
    ...(addedScriptCount > 0 || manifest.scripts
      ? {
          scripts: sorted({
            ...scripts,
            ...currentScripts,
          }),
        }
      : {}),
  })
}

/** Whether `source` imports `identifier` from `from`, however Biome wrapped it. */
export function importsIdentifier(
  source: string,
  identifier: string,
  from: string,
): boolean {
  const statements = source.matchAll(
    /import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/gu,
  )

  for (const [, names = '', module] of statements) {
    if (module !== from) {
      continue
    }

    const imported = names
      .split(',')
      .map((entry) => entry.trim())
      .includes(identifier)

    if (imported) {
      return true
    }
  }

  return false
}

/** Puts an import at the top of the file; Biome sorts it into its group. */
async function addImport(
  path: string,
  identifier: string,
  from: string,
): Promise<void> {
  const source = await readFile(path, 'utf8')
  const alreadyImported = importsIdentifier(source, identifier, from)

  if (alreadyImported) {
    return
  }

  await writeFile(
    path,
    `import { ${identifier} } from '${from}'\n${source}`,
    'utf8',
  )
}

/** The line holding `marker`, whatever its indent, from `from` on. */
function markerLine(
  source: string,
  marker: string,
  from = 0,
):
  | {
      indent: string
      index: number
    }
  | undefined {
  const line = new RegExp(`^([ \\t]*)${marker}\\b.*$`, 'gmu')

  line.lastIndex = from

  const match = line.exec(source)

  return match
    ? {
        indent: match[1] ?? '',
        index: match.index,
      }
    : undefined
}

export type SearchModuleEdit =
  | {
      problem: string
    }
  | {
      source: string
    }

/**
 * The search module with the index registered, or why it cannot be. One
 * function for the check and the write. The index counts as registered only
 * inside the `indexes` array, above its marker.
 */
export function registerIndex(
  source: string,
  identifier: string,
): SearchModuleEdit {
  const next = source
  const register = next.indexOf('SearchModule.register(')
  const opening = /indexes\s*:\s*\[/u.exec(next.slice(register))
  const marker = markerLine(next, INDEXES_MARKER, register)
  const start = opening ? register + opening.index + opening[0].length : -1

  const markerOutsideIndexes = {
    problem: `${INDEXES_MARKER} — not inside SearchModule's \`indexes\` array; add the index there by hand, or put the marker back at its end`,
  }

  if (!opening || !marker) {
    return markerOutsideIndexes
  }

  const arrayClosedBeforeMarker =
    marker.index < start ? true : next.slice(start, marker.index).includes(']')

  if (arrayClosedBeforeMarker) {
    return markerOutsideIndexes
  }

  const entries = next
    .slice(start, marker.index)
    .split('\n')
    .map((line) => line.replace(/\/\/.*$/u, ''))
    .join(' ')
    .split(/[\s,]+/u)
    .filter(Boolean)

  const alreadyRegistered = entries.includes(identifier)

  if (alreadyRegistered) {
    return {
      source: next,
    }
  }

  return {
    source: `${next.slice(0, marker.index)}${marker.indent}${identifier},\n${next.slice(marker.index)}`,
  }
}

export async function addReference(
  path: string,
  reference: string,
): Promise<void> {
  const config = await readJson<{
    references?: {
      path: string
    }[]
    [key: string]: unknown
  }>(path)
  const references = config.references ?? []

  const alreadyReferenced = references.some((entry) => entry.path === reference)

  if (alreadyReferenced) {
    return
  }

  await writeJson(path, {
    ...config,
    references: [
      ...references,
      {
        path: reference,
      },
    ],
  })
}

const DOCS_MARKER = '// turystack:entities'

/**
 * The index's page in the blueprint › Data Modelling, beside the table it reads
 * (blueprint-skill). Written once; listed in the domain group's `_meta.ts` when the
 * group exists. Returns what the summary says about it.
 */
async function writeDocsPage(
  root: string,
  domain: string,
  name: string,
  shape: IndexShape | undefined,
  language: IndexLanguage,
): Promise<string> {
  const blueprint = await blueprintDirectory(root)
  const content = resolve(root, blueprint, 'content')

  const contentExists = await exists(content)

  if (!contentExists) {
    return 'no blueprint — page skipped'
  }

  const slug = `${indexNames(name).file}-search`
  const group = resolve(content, 'data-modelling', domain)
  const page = resolve(group, `${slug}.mdx`)
  const relative = `${blueprint}/content/data-modelling/${domain}/${slug}.mdx`
  let said: string
  const pageExists = await exists(page)

  if (pageExists) {
    said = `${relative} kept`
  } else if (shape) {
    await mkdir(group, {
      recursive: true,
    })
    await writeFile(
      page,
      renderSearchDocsPage(domain, name, shape, language),
      'utf8',
    )
    said = `${relative} (fill the intro)`
  } else {
    return `${relative} not written: the declaration was already there`
  }

  const meta = resolve(group, '_meta.ts')
  const entry = `'${slug}': '${searchDocsTitle(name)}',`

  const metaExists = await exists(meta)

  if (!metaExists) {
    return `${said} — no data-modelling/${domain}/_meta.ts to list it in`
  }

  const source = await readFile(meta, 'utf8')
  const marker = markerLine(source, DOCS_MARKER)
  const alreadyListed = containsLines(source, entry)

  if (alreadyListed) {
    return said
  }

  if (!marker) {
    return `${said} — list it in data-modelling/${domain}/_meta.ts by hand`
  }

  await writeFile(
    meta,
    `${source.slice(0, marker.index)}${marker.indent}${entry}\n${source.slice(marker.index)}`,
    'utf8',
  )

  return said
}

/** `pt-br` when the product is Portuguese first; `simple` folds any other. */
async function indexLanguage(root: string): Promise<IndexLanguage> {
  const locales = await readWorkspaceLocales(root)

  return locales?.baseLocale === 'pt-br' ? 'pt-br' : 'simple'
}

export async function runAddSearchIndex(
  options: AddSearchIndexOptions,
): Promise<void> {
  validateName(options.domain, 'Domain name')

  const name = indexName(options.name)
  const names = indexNames(name)
  const root = await requireWorkspaceRoot(options.workingDirectory)
  const scope = workspaceScope(await readWorkspaceName(root))
  const domainPackage = `${scope}/${options.domain}`
  const domain = resolve(root, 'domains', options.domain)
  const api = resolve(root, 'apps', API_NAME)
  const appModule = resolve(api, APP_MODULE)
  const searchModule = resolve(api, SEARCH_MODULE.file)
  const apiBuild = resolve(api, 'tsconfig.build.json')
  const barrel = resolve(domain, 'src/index.ts')
  const indexFile = `src/search/${names.file}.index.ts`
  const testFile = `src/search/${names.file}.index.test.ts`

  // Every file this command edits is checked before any is written, as
  // `add domain` and `add audience` do: a failure leaves nothing behind.
  const problems: string[] = []

  for (const [path, what] of [
    [
      resolve(domain, 'package.json'),
      `the domain ${options.domain} — run \`turystack add domain ${options.domain}\` first`,
    ],
    [
      barrel,
      'the domain barrel the index is exported from',
    ],
    [
      resolve(api, 'package.json'),
      'the API manifest',
    ],
    [
      appModule,
      'the root module the search module is imported in',
    ],
  ] as const) {
    const found = await exists(path)

    if (!found) {
      problems.push(`${path}: not found — ${what}`)
    }
  }

  const appModuleExists = await exists(appModule)

  if (appModuleExists) {
    const edit = registerModule(
      await readFile(appModule, 'utf8'),
      SEARCH_MODULE,
      MODULES_MARKER,
    )

    if ('problem' in edit) {
      problems.push(`${appModule}: ${edit.problem}`)
    }
  }

  const searchModuleExists = await exists(searchModule)
  const searchModuleSource = searchModuleExists
    ? await readFile(searchModule, 'utf8')
    : renderSearchModule()
  const indexEdit = registerIndex(searchModuleSource, names.index)

  if ('problem' in indexEdit) {
    problems.push(`${searchModule}: ${indexEdit.problem}`)
  }

  const apiBuildExists = await exists(apiBuild)

  if (apiBuildExists) {
    try {
      JSON.parse(await readFile(apiBuild, 'utf8'))
    } catch {
      problems.push(`${apiBuild}: not JSON — the domain is referenced there`)
    }
  }

  // The declaration is written once. When it is already there it is the
  // owner's, edited or not, and neither it nor its test is touched again.
  const declared = await exists(resolve(domain, indexFile))
  const schemaPath = resolve(root, DATABASE_SCHEMA)
  const schema = await readDatabaseSchema(root)
  const columns = schema ? readTableColumns(schema, name) : undefined
  let shape: IndexShape | undefined

  if (!declared && columns) {
    try {
      shape = shapeIndex(name, columns)
    } catch (error) {
      problems.push(`${schemaPath}: ${(error as Error).message}`)
    }
  }

  // The key's prefix is the table's when the schema declares it; a stub, for
  // a table not written yet, takes it from --id-prefix — never from the name.
  const tableKey = columns?.find((column) => column.primaryKey)
  const idPrefix = tableKey ? tableKey.idPrefix : options.idPrefix
  const disagrees =
    tableKey && options.idPrefix ? idPrefix !== options.idPrefix : false

  if (disagrees) {
    const declaredKey = idPrefix
      ? `schema.id('${idPrefix}')`
      : `schema.${tableKey?.type}(), not a prefixed id`

    problems.push(
      `${schemaPath}: --id-prefix ${options.idPrefix} disagrees with the key of ${name}, ${tableKey?.name}: ${declaredKey}`,
    )
  }

  const needsPrefix = declared ? false : !columns

  if (needsPrefix && !idPrefix) {
    problems.push(
      `${name} is not declared in ${DATABASE_SCHEMA}, so the stub's key needs --id-prefix <abc>: the prefix its table will be keyed by, schema.id('<abc>')`,
    )
  }

  if (problems.length > 0) {
    throw new Error(
      [
        'Nothing was written: add search-index needs these first.',
        ...problems.map((problem) => `  ${problem}`),
      ].join('\n'),
    )
  }

  const { localRoot, registry } = await resolvePackageSource(
    LOCAL_ROOT_MARKER,
    options.localRoot,
  )

  const language = await indexLanguage(root)
  const written: string[] = []
  const kept: string[] = []
  let docs = ''

  await step(
    {
      done: `Index ${name} declared in domains/${options.domain}`,
      failed: 'Could not add the search index',
      start: `Declaring the ${name} index`,
    },
    async () => {
      // The domain: the migration script, the declaration and its contract
      // test. The test is written with the declaration it proves, never
      // beside one the owner already has.
      const migrationScriptExists = await exists(
        resolve(domain, MIGRATION_SCRIPT),
      )

      if (migrationScriptExists) {
        kept.push(MIGRATION_SCRIPT)
      } else {
        await writeFiles(domain, {
          [MIGRATION_SCRIPT]: renderMigrationScript(scope),
        })
        written.push(MIGRATION_SCRIPT)
      }

      if (declared) {
        kept.push(indexFile)
      } else {
        // Written as it is, not through the comment stripping: the header
        // (and the template's instructions) are for the owner to read.
        await mkdir(resolve(domain, 'src/search'), {
          recursive: true,
        })
        await writeFile(
          resolve(domain, indexFile),
          shape
            ? renderIndexFile(name, shape, language)
            : renderIndexTemplate(name, language, idPrefix ?? ''),
          'utf8',
        )

        written.push(indexFile)

        const testFileExists = await exists(resolve(domain, testFile))

        if (testFileExists) {
          kept.push(testFile)
        } else {
          await writeFiles(domain, {
            [testFile]: renderIndexTest(
              name,
              shape ?? templateShape(name, idPrefix),
            ),
          })
          written.push(testFile)
        }
      }

      const barrelSource = await readFile(barrel, 'utf8')
      const exported = `export { ${names.document}, ${names.index} } from '@/search/${names.file}.index.js'`

      const exportLinePresent = containsLines(barrelSource, exported)
      const alreadyExported = exportLinePresent
        ? true
        : new RegExp(`\\b${names.index}\\b`, 'u').test(barrelSource)

      if (!alreadyExported) {
        await writeFile(
          barrel,
          `${barrelSource.replace(/\n*$/u, '\n')}${exported}\n`,
          'utf8',
        )
      }

      await addToManifest(
        resolve(domain, 'package.json'),
        {
          ...SEARCH_DEPENDENCIES,
          ...turystackSpecs(
            domain,
            localRoot,
            [
              ...SEARCH_TURYSTACK,
            ],
            registry,
          ),
        },
        {
          [MIGRATION_COMMAND]: `node ${MIGRATION_SCRIPT}`,
        },
      )

      // The API: the library, the domain, and the registration.
      await addToManifest(resolve(api, 'package.json'), {
        '@opentelemetry/api': SEARCH_DEPENDENCIES['@opentelemetry/api'],
        [domainPackage]: 'workspace:*',
        ...turystackSpecs(
          api,
          localRoot,
          [
            ...SEARCH_TURYSTACK,
          ],
          registry,
        ),
      })

      const apiBuildPresent = await exists(apiBuild)

      if (apiBuildPresent) {
        await addReference(
          apiBuild,
          `../../domains/${options.domain}/tsconfig.build.json`,
        )
      }

      const edit = registerModule(
        await readFile(appModule, 'utf8'),
        SEARCH_MODULE,
        MODULES_MARKER,
      )

      if ('problem' in edit) {
        throw new Error(`${appModule}: ${edit.problem}`)
      }

      if ('problem' in indexEdit) {
        throw new Error(`${searchModule}: ${indexEdit.problem}`)
      }

      await writeFile(appModule, edit.source, 'utf8')
      await writeFiles(api, {
        [SEARCH_MODULE.file]: indexEdit.source,
      })

      const readme = resolve(api, 'README.md')

      const readmeExists = await exists(readme)
      const readmeNeedsSection = readmeExists
        ? !/^## Search$/mu.test(await readFile(readme, 'utf8'))
        : false

      if (readmeNeedsSection) {
        const text = await readFile(readme, 'utf8')

        await writeFile(
          readme,
          `${text.replace(/\n*$/u, '\n')}\n${README_SECTION}`,
          'utf8',
        )
      }

      docs = await writeDocsPage(
        root,
        options.domain,
        name,
        declared ? undefined : (shape ?? templateShape(name, idPrefix)),
        language,
      )
      await addImport(searchModule, names.index, domainPackage)
    },
  )

  if (options.install) {
    await step(
      {
        done: 'Workspace linked',
        failed: 'Dependency installation failed',
        start: 'Linking the workspace with pnpm',
      },
      () => installWorkspace(root),
    )
  }

  await step(
    {
      done: 'Index formatted',
      failed: 'Could not format the index',
      start: 'Formatting with Biome',
    },
    async () => {
      for (const target of [
        domain,
        api,
      ]) {
        await formatDirectory(
          target,
          await resolveBiomeConfig(
            target,
            root,
            localRoot,
            CLI_DIRECTORY,
            'backend',
          ),
          {
            kind: 'backend',
            scope,
          },
        )
      }
    },
  )

  const testWritten = written.includes(testFile)

  note(
    [
      `Index      ${name}  ·  domains/${options.domain}/${indexFile}`,
      `Fields     ${
        declared
          ? 'the declaration already there'
          : shape
            ? `from the ${name} table: ${shape.fields.map((field) => `${field.column} (${field.type})`).join(', ')}`
            : `table ${name} not found in ${DATABASE_SCHEMA} — fill in the template`
      }`,
      `Test       ${testWritten ? `domains/${options.domain}/${testFile} (memory adapter)` : 'kept as it was'}`,
      ...(shape?.tenantNote
        ? [
            `Tenant     ${shape.tenantNote}`,
          ]
        : []),
      `API        SearchModule (postgres, own pool on DATABASE_URL) in apps/api/${SEARCH_MODULE.file}`,
      `Docs       ${docs}`,
      'Engines    opensearch/elasticsearch need an indexing worker (SRC-3) — not generated',
      ...(kept.length > 0
        ? [
            `Kept       ${kept.join(', ')} — already there`,
          ]
        : []),
    ].join('\n'),
    'Search index added',
  )

  outro(
    `Next: once the ${name} table has its migration, pnpm --filter ${domainPackage} ${MIGRATION_COMMAND} ${name} — then pnpm database:migrate.`,
  )
}
