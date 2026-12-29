import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import type { GeneratedFiles } from '../../../workspace/fs.js'
import { workspaceScope } from '../../../workspace/names.js'
import type { Features } from '../questions/features.js'
import { e2eApiPort, flociPort } from './local-aws.js'
import { contactTokensOf, templateSources } from './template-sources.js'

// turystack-proof:pattern-data — this file emits an app's E2E suite as source text.

/**
 * The E2E suite of the API: one suite, two targets. One file per controller
 * per audience, outside `src` (`e2e/<audience>/<domain>/<resource>.e2e.test.ts`),
 * its helpers in `e2e/support/`, written against HTTP with the target's
 * client — never a module of the app or its database — and a critical case
 * written `smoke(…)`.
 *
 * - `test:e2e` — the local target: this app started by `vitest.e2e.local.ts`
 *   on the disposable `E2E_DATABASE_URL` database; every case, every night;
 * - `test:e2e:smoke` — the same target: only the `smoke(…)` cases, what a
 *   pull request runs;
 * - `test:smoke` — a stage (`API_URL`, `TEST_API_KEY`, `STAGE`): only the
 *   `smoke(…)` cases, after every deploy, no retry;
 * - `test:e2e:full` — the same stage: every case, every night, one retry and
 *   the flaky reported.
 *
 * Before the run opens, the suite holds the OpenAPI the API publishes to the
 * contract, audience by audience, and refuses an API that drifted from it.
 */

/**
 * The suite's support files ship as real files in `templates/api`: the
 * local target and its workers' stage, the standing environment and the waves
 * of the run by domain. Only the names and ports change between projects.
 */
const API_TEMPLATE_DIRECTORY = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../../templates/api',
)

/** A command that starts the workers' stage on Floci: never with the shell's AWS account. */
const UNPROFILED =
  'env -u AWS_PROFILE -u AWS_DEFAULT_PROFILE -u AWS_SESSION_TOKEN'

/**
 * The scripts of the runs — the pull request's, the night's, E2E Smoke's and
 * E2E Full's — and \`e2e:serve\`, the local target as a process of its own,
 * which a web app's \`local\` project starts.
 *
 * \`e2e:up\` leaves that target standing; \`e2e:run [domains…]\` runs the
 * suite against it, \`e2e:refresh [--api]\` brings it to the code as it is now
 * and \`e2e:down\` stops it. \`test:e2e:domains\` is the whole suite by domain,
 * in waves, the workers' handlers last, on a target of its own.
 */
export const E2E_SCRIPTS = {
  'e2e:down': `${UNPROFILED} tsx e2e/support/standing.ts down`,
  'e2e:refresh': `${UNPROFILED} tsx e2e/support/standing.ts refresh`,
  'e2e:run': `${UNPROFILED} tsx e2e/support/standing.ts run`,
  'e2e:serve': 'tsx e2e/support/serve.ts',
  'e2e:up': `${UNPROFILED} tsx e2e/support/standing.ts up`,
  'test:e2e': 'vitest run --config vitest.e2e.config.ts',
  'test:e2e:domains': `${UNPROFILED} vitest run --config vitest.e2e.domains.config.ts`,
  'test:e2e:full': 'vitest run --config vitest.e2e.full.config.ts',
  'test:e2e:smoke': 'vitest run --config vitest.e2e.smoke.config.ts',
  'test:smoke': 'vitest run --config vitest.smoke.config.ts',
} as const

type Run = {
  config: keyof typeof CONFIGS
  suite: 'full' | 'smoke'
  target: 'local' | 'stage'
  what: string
}

const CONFIGS = {
  'vitest.e2e.config.ts': {
    suite: 'full',
    target: 'local',
    what: 'Every case, against this app started locally on the disposable E2E database: once a night.',
  },
  'vitest.e2e.full.config.ts': {
    suite: 'full',
    target: 'stage',
    what: 'Every case, against the stage of API_URL: once a night, one retry, the flaky reported.',
  },
  'vitest.e2e.smoke.config.ts': {
    suite: 'smoke',
    target: 'local',
    what: 'The smoke(…) cases, against this app started locally on the disposable E2E database: what a pull request runs.',
  },
  'vitest.smoke.config.ts': {
    suite: 'smoke',
    target: 'stage',
    what: 'The smoke(…) cases, against the stage of API_URL: after every deploy, no retry.',
  },
} as const satisfies Record<string, Omit<Run, 'config'>>

function renderConfig(
  config: keyof typeof CONFIGS,
  features: Features,
): string {
  const run = CONFIGS[config]
  const local = run.target === 'local'
  // Functions publish no OpenAPI: the pull request holds the same controllers to
  // the contract, on the server.
  const holdsContract = local || !features.has('serverless')
  const targetOption = local
    ? "    localSetup: './vitest.e2e.local.ts',"
    : "    environmentFile: '../../.env',"

  return `import { mergeConfig } from 'vitest/config'

import { e2eConfig } from '@turystack/nestjs-testing/e2e/vitest'

/**
 * ${run.what}
 * Around one run of the test audience the global setup opens and cleans.
 * The suite lives in \`e2e/\`, outside what ships.
 */
export default mergeConfig(
  e2eConfig({${
    holdsContract
      ? `
    contract: './src/contract/contract.ts',`
      : ''
  }
${targetOption}
    root: import.meta.dirname,
    suite: '${run.suite}',
    target: '${run.target}',
  }),
  {
    resolve: {
      tsconfigPaths: true,
    },
    test: {
      include: [
        'e2e/**/*.e2e.test.ts',
      ],
    },
  },
)
`
}

/** The API's suite's global setup on the local target: the local target, started on a free port. */
const LOCAL_SETUP = `import { startLocalTarget } from './e2e/support/local-target.js'

export default async function setup() {
  const local = await startLocalTarget({
    port: 0,
  })

  return () => local.close()
}
`

const DOMAINS_CONFIG = `import { env as processEnvironment } from 'node:process'

import { e2eConfig } from '@turystack/nestjs-testing/e2e/vitest'

import { e2eDomainProjects } from './e2e/support/e2e-domains.js'

/**
 * The suite by domain, in waves, after one setup: \`test:e2e:domains\` starts
 * the app; \`e2e:run\` attaches to the one \`e2e:up\` left standing.
 */
export default e2eConfig({
  attachSetup: './e2e/support/attach-setup.ts',
  contract: './src/contract/contract.ts',
  // At the run's end: an event a worker failed on to the last retry fails the run.
  deadLetterQueues: './e2e/support/dead-letter-queues.ts',
  // Read only by a run attached to the standing environment: the base the
  // setup's own variables are applied over.
  environmentFile:
    processEnvironment.E2E_ATTACH === '1' ? '../../.env' : undefined,
  localSetup: './vitest.e2e.local.ts',
  projects: e2eDomainProjects(),
  root: import.meta.dirname,
  suite: 'full',
  target: 'local',
  vite: {
    resolve: {
      tsconfigPaths: true,
    },
  },
})
`

/**
 * The suite's support files: the three configs, the targets' edges, the
 * local target — its preparation, the workers' \`e2e\` stage it provisions,
 * the app it starts, its global setup and its process of its own. The cases themselves are written one per
 * controller, under \`e2e/<audience>/<domain>/\`.
 */
export function generateApiE2eFiles(context: {
  instance: number
  project: string
  features: Features
}): GeneratedFiles {
  return {
    ...templateSources(
      API_TEMPLATE_DIRECTORY,
      {
        '      // __WHATSAPP_DELIVERY__\n': context.features.has('phone_proof')
          ? "      // A run never calls Meta, whatever the root .env delivers with.\n      'WHATSAPP_DELIVERY=local',\n"
          : '',
        ...contactTokensOf(context.features),
        __E2E_API_PORT__: String(e2eApiPort(context.instance)),
        __FLOCI_PORT__: String(flociPort(context.instance)),
        __PROJECT__: context.project,
        __SCOPE__: workspaceScope(context.project),
      },
      context.features,
    ),
    'vitest.e2e.config.ts': renderConfig(
      'vitest.e2e.config.ts',
      context.features,
    ),
    'vitest.e2e.domains.config.ts': DOMAINS_CONFIG,
    'vitest.e2e.full.config.ts': renderConfig(
      'vitest.e2e.full.config.ts',
      context.features,
    ),
    'vitest.e2e.local.ts': LOCAL_SETUP,
    'vitest.e2e.smoke.config.ts': renderConfig(
      'vitest.e2e.smoke.config.ts',
      context.features,
    ),
    'vitest.smoke.config.ts': renderConfig(
      'vitest.smoke.config.ts',
      context.features,
    ),
  }
}
