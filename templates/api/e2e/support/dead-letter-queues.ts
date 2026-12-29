import { createRequire } from 'node:module'
import path from 'node:path'
import { env as processEnvironment } from 'node:process'

import { LOCAL_CREDENTIALS, localTarget } from '@turystack/nestjs-events/local'
import type {
  DeadLetterQueueSource,
  DeadLetterSqsModule,
} from '@turystack/nestjs-testing/e2e/vitest'

import { repositoryRoot } from './database.js'
import { E2E_STAGE } from './e2e-stage.js'

/** The project every queue is named by (`WorkersModule.register`). */
const PROJECT = '__PROJECT__'

/**
 * The `e2e` stage's dead-letter queues on the local AWS (Floci), read at the
 * run's end by the gate of `e2eConfig({ deadLetterQueues })`: any message in
 * `e2e-__PROJECT__-…-dlq` fails the run. The SQS client is the workers' own,
 * at the endpoint of the run's environment.
 */
export function deadLetterQueues(): DeadLetterQueueSource {
  const target = localTarget(processEnvironment)
  const workers = createRequire(
    path.join(repositoryRoot, 'apps/workers/package.json'),
  )

  return {
    client: {
      credentials: {
        ...LOCAL_CREDENTIALS,
      },
      endpoint: target.endpoint,
      region: target.region,
    },
    project: PROJECT,
    sqs: workers('@aws-sdk/client-sqs') as DeadLetterSqsModule,
    stage: E2E_STAGE,
  }
}
