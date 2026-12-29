import process, { env as processEnvironment } from 'node:process'
import path from 'node:path'
import { parseArgs } from 'node:util'

import {
  E2E_STANDING_FILE_VARIABLE,
  serveStanding,
} from '@turystack/nestjs-testing/e2e/vitest'

import { repositoryRoot } from './database.js'
import { restartLocalApi, startLocalTarget } from './local-target.js'

const { values } = parseArgs({
  options: {
    port: {
      type: 'string',
    },
  },
})
const ports = {
  port: Number(values.port ?? 0),
}

if (processEnvironment[E2E_STANDING_FILE_VARIABLE]) {
  // Started by `e2e:up` / `e2e:refresh`: the state goes where they read it.
  await serveStanding({
    environmentFile: path.join(repositoryRoot, '.env'),
    start: (previous) =>
      previous ? restartLocalApi(ports, previous) : startLocalTarget(ports),
  })
} else {
  const local = await startLocalTarget(ports)

  console.info('E2E local target started', {
    apiUrl: local.apiUrl,
  })

  for (const signal of [
    'SIGINT',
    'SIGTERM',
  ] as const) {
    process.once(signal, async () => {
      await local.close()
      process.exit(0)
    })
  }
}
