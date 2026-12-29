import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, realpath, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

import { describe, expect, it } from 'vitest'

import { writeFiles } from '../../../workspace/fs.js'
import { generateDomainFiles } from './domain-template.js'

const run = promisify(execFile)

const SOURCE_ROOT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../../..',
)

/** `tsc-alias` is a dependency of what a domain generates, not of this CLI. */
const ALIAS_BIN = resolve(SOURCE_ROOT, 'nestjs-server/node_modules/.bin')

/** What `pnpm install` would link, from the source tree. */
const LINKS = {
  '@turystack/backend-config': 'backend-config',
  // The aggregate the domain is born with, under entities/: its entity, its list query.
  '@turystack/entity': 'entity',
  '@turystack/exceptions': 'exceptions',
  '@turystack/fields': 'fields',
  '@turystack/query-dsl': 'query-dsl',
  '@types/node': 'cli/node_modules/@types/node',
  // Its entity schema; the CLI itself has no zod of its own to lend.
  zod: 'query-dsl/node_modules/zod',
}

/** The domain as `add domain` writes it: it references no other package. */
async function generatedDomain(): Promise<string> {
  const root = await realpath(
    await mkdtemp(resolve(tmpdir(), 'turystack-domain-build-')),
  )
  const domain = resolve(root, 'domains/billing')

  await writeFiles(
    domain,
    generateDomainFiles({
      dependencies: {},
      devDependencies: {},
      options: {
        entity: 'subscription',
        idPrefix: 'sub',
        install: false,
        name: 'billing',
        workingDirectory: root,
      },
      scope: '@acme',
    }),
  )
  for (const [name, source] of Object.entries(LINKS)) {
    const link = resolve(domain, 'node_modules', name)

    await mkdir(dirname(link), {
      recursive: true,
    })
    await symlink(resolve(SOURCE_ROOT, source), link)
  }

  return domain
}

describe('a domain add domain writes', () => {
  /**
   * `tsc` leaves `@/…` in the JavaScript it emits, and Node cannot resolve it:
   * a domain with no alias rewrite built, typechecked and passed its tests,
   * then failed with ERR_MODULE_NOT_FOUND the moment the API imported it. So
   * this runs the manifest's own `build`, and imports what it produced in a
   * Node of its own, the way the API does.
   */
  it.skipIf(!existsSync(resolve(ALIAS_BIN, 'tsc-alias')))(
    'builds into a dist Node can import',
    async () => {
      const domain = await generatedDomain()
      const { scripts } = (
        await import(pathToFileURL(resolve(domain, 'package.json')).href, {
          with: {
            type: 'json',
          },
        })
      ).default as {
        scripts: Record<string, string>
      }

      expect(scripts.build).toBeDefined()

      await run(
        'sh',
        [
          '-c',
          scripts.build ?? '',
        ],
        {
          cwd: domain,
          env: {
            ...process.env,
            PATH: [
              resolve(SOURCE_ROOT, 'cli/node_modules/.bin'),
              ALIAS_BIN,
              process.env.PATH,
            ].join(':'),
          },
        },
      )

      const { stdout } = await run(process.execPath, [
        '--input-type=module',
        '--eval',
        `const domain = await import(${JSON.stringify(pathToFileURL(resolve(domain, 'dist/index.js')).href)})
console.log(domain.billingExceptions.notFound.code)
console.log(Object.keys(domain.subscriptionSchema.shape).join(' '))`,
      ])

      expect(stdout.trim()).toBe(
        'billing.not_found\nsubscription_id created_at',
      )
    },
    60_000,
  )
})
