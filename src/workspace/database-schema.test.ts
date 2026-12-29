import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  databaseEnumsFile,
  databaseSchemaFile,
  databaseSchemaOf,
  readDatabaseSchema,
} from './database-schema.js'
import { writeFiles } from './fs.js'

const directories: string[] = []

async function project(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(resolve(tmpdir(), 'turystack-schema-'))

  directories.push(root)
  await writeFiles(root, files)

  return root
}

afterEach(async () => {
  for (const directory of directories.splice(0)) {
    await rm(directory, {
      force: true,
      recursive: true,
    })
  }
})

describe('the tables of a project', () => {
  it('are named by the domain that owns them', () => {
    expect(databaseSchemaFile('orders')).toBe(
      'packages/database/src/schema/orders.ts',
    )
    expect(databaseEnumsFile('iam')).toBe(
      'packages/database/src/schema/iam.enums.ts',
    )
  })

  it('are read from every domain, without the closed sets, the tests or what is elsewhere', async () => {
    const root = await project({
      'packages/database/src/database.migration.ts': 'migration\n',
      'packages/database/src/schema/iam.enums.ts': 'enums\n',
      'packages/database/src/schema/iam.ts': 'iam\n',
      'packages/database/src/schema/notes.md': 'notes\n',
      'packages/database/src/schema/orders.test.ts': 'test\n',
      'packages/database/src/schema/orders.ts': 'orders\n',
    })

    expect(await readDatabaseSchema(root)).toBe('iam\n\norders\n')
  })

  it('are the same from the files create is about to write', () => {
    expect(
      databaseSchemaOf({
        'src/index.ts': 'index\n',
        'src/schema/iam.enums.ts': 'enums\n',
        'src/schema/iam.ts': 'iam\n',
      }),
    ).toBe('iam\n')
  })

  it('are undefined in a project with no schema', async () => {
    expect(await readDatabaseSchema(await project({}))).toBeUndefined()
  })
})
