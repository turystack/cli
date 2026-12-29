import path from 'node:path'
import process, { env as processEnvironment } from 'node:process'

import { runStandingCommand } from '@turystack/nestjs-testing/e2e/vitest'

import { e2eDomainProjects } from './e2e-domains.js'

/** The standing API's own port, apart from `pnpm design` and `pnpm dev`: `E2E_API_PORT`, else __E2E_API_PORT__. */
const port = processEnvironment.E2E_API_PORT ?? '__E2E_API_PORT__'
const root = path.resolve(import.meta.dirname, '../..')

process.exitCode = await runStandingCommand(process.argv.slice(2), {
  config: 'vitest.e2e.domains.config.ts',
  projects: e2eDomainProjects().map((project) => project.name),
  root,
  serve: {
    args: [
      'e2e/support/serve.ts',
      '--port',
      port,
    ],
    command: path.join(root, 'node_modules/.bin/tsx'),
  },
})
