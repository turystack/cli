import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

import { describe, expect, it } from 'vitest'

const run = promisify(execFile)
const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const ENTRY = resolve(PACKAGE_ROOT, 'dist/index.js')

/**
 * `--version` against the manifest.
 *
 * The number used to be a constant in `index.ts`, and it answered `0.0.1` long
 * after the package had shipped a second major. A version a tool reports about
 * itself is the first thing a bug report quotes, so it is worth a check that
 * cannot go stale.
 */
describe('turystack --version', () => {
  // Skipped, and shown so, in a checkout whose build has not run.
  it.skipIf(!existsSync(ENTRY))(
    'reports the version the manifest declares',
    async () => {
      const declared = (
        JSON.parse(
          await readFile(resolve(PACKAGE_ROOT, 'package.json'), 'utf8'),
        ) as {
          version: string
        }
      ).version
      const { stdout } = await run(process.execPath, [
        ENTRY,
        '--version',
      ])

      expect(stdout.trim()).toBe(declared)
    },
  )
})
