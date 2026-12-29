import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { env as processEnvironment } from 'node:process'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'

export const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../..',
)

export type Environment = Record<string, string | undefined>

type Target = {
  database: string
  host: string
  port: string
}

const LOOPBACK = new Set([
  '127.0.0.1',
  '::1',
  '[::1]',
  'localhost',
])

/**
 * Which server and which database a connection string reaches — the part two
 * strings have to share to be one database. The scheme (`postgres` or
 * `postgresql`), the credentials and the query (`?sslmode=…`) do not
 * change where the rows land.
 */
export function databaseOf(url: string): Target {
  assert.ok(
    URL.canParse(url),
    `not a connection string: ${url.replace(/\/\/[^@]*@/u, '//…@')}`,
  )

  const parsed = new URL(url)
  const host = parsed.hostname.toLowerCase()
  const loopback = LOOPBACK.has(host)

  return {
    database: decodeURIComponent(parsed.pathname.replace(/^\//u, '')),
    host: loopback ? 'localhost' : host,
    port: parsed.port || '5432',
  }
}

export function sameDatabase(left: string, right: string): boolean {
  const leftTarget = databaseOf(left)
  const rightTarget = databaseOf(right)

  return (
    leftTarget.host === rightTarget.host &&
    leftTarget.port === rightTarget.port &&
    leftTarget.database === rightTarget.database
  )
}

/**
 * The environment the e2e suite runs with: the repository's `.env` under
 * whatever the shell exported, and `DATABASE_URL` pointed at
 * `E2E_DATABASE_URL`.
 *
 * It refuses, before anything connects, when there is no e2e database, when
 * its name does not end in `_e2e`, or when it is the development database —
 * compared by server and database, not by spelling, against the
 * `DATABASE_URL` of the shell and the one in `.env` both, since a shell
 * variable hides the file's. An e2e run signs people up and writes their
 * organizations; that is not data to mix into the database someone works in.
 */
export function e2eEnvironment(
  shell: Environment = processEnvironment,
  file = path.join(repositoryRoot, '.env'),
): Environment {
  const fileExists = existsSync(file)
  const fromFile: Environment = fileExists
    ? parseEnv(readFileSync(file, 'utf8'))
    : {}
  const target = shell.E2E_DATABASE_URL ?? fromFile.E2E_DATABASE_URL

  assert.ok(
    target,
    'E2E_DATABASE_URL is not set: the e2e suite runs against a database of its own. Add it to .env (see .env.example), or export it.',
  )

  const { database } = databaseOf(target)

  assert.match(
    database,
    /^\w+_e2e$/u,
    `E2E_DATABASE_URL names the database "${database}": an e2e database is named <name>_e2e, so a mistyped URL cannot point the suite at a database someone works in.`,
  )

  for (const development of [
    shell.DATABASE_URL,
    fromFile.DATABASE_URL,
  ]) {
    if (!development) {
      continue
    }

    const same = sameDatabase(target, development)

    assert.ok(
      !same,
      'E2E_DATABASE_URL is the same database as DATABASE_URL: the e2e suite would write into the development database. Point it at a database of its own.',
    )
  }

  return {
    ...fromFile,
    ...shell,
    DATABASE_URL: target,
  }
}
