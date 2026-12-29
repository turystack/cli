import { readdir, readFile } from 'node:fs/promises'
import { basename, resolve } from 'node:path'

import { exists, type GeneratedFiles } from './fs.js'

// turystack-proof:pattern-data — this file reads source text, so the code it
// names is data, not this project's own.

/** Where every domain declares its tables, one file each. */
export const DATABASE_SCHEMA = 'packages/database/src/schema'

/** The file a domain's tables are declared in. */
export function databaseSchemaFile(domain: string): string {
  return `${DATABASE_SCHEMA}/${domain}.ts`
}

/** The closed sets of the domain's columns, beside its tables. */
export function databaseEnumsFile(domain: string): string {
  return `${DATABASE_SCHEMA}/${domain}.enums.ts`
}

/** A file of `schema/` that declares tables, not their closed sets or a test. */
function declaresTables(path: string): boolean {
  const typescriptFile = path.endsWith('.ts')

  if (!typescriptFile) {
    return false
  }

  return !/\.(enums|test)\.ts$/u.test(basename(path))
}

/** The tables of every domain as one source, from the package's files by path. */
export function databaseSchemaOf(files: GeneratedFiles): string {
  return Object.entries(files)
    .filter(([path]) => {
      const inSchema = /(^|\/)src\/schema\/[^/]+$/u.test(path)

      return inSchema ? declaresTables(path) : false
    })
    .sort(([one], [other]) => one.localeCompare(other))
    .map(([, source]) => source)
    .join('\n')
}

/** The same source read from a project, or `undefined` when it has no schema. */
export async function readDatabaseSchema(
  root: string,
): Promise<string | undefined> {
  const directory = resolve(root, DATABASE_SCHEMA)
  const directoryExists = await exists(directory)

  if (!directoryExists) {
    return undefined
  }

  const names = (await readdir(directory)).filter(declaresTables)
  const sources = await Promise.all(
    names.map(async (name) => [
      `src/schema/${name}`,
      await readFile(resolve(directory, name), 'utf8'),
    ]),
  )

  return databaseSchemaOf(Object.fromEntries(sources))
}
