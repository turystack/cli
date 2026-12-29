import { env as processEnvironment } from 'node:process'

import { readyE2eStageForRun } from './e2e-stage.js'

/**
 * A run attached to the standing environment (`e2e:run`), before it opens:
 * the workers' queues emptied, as the local setup empties them before
 * every run.
 */
export default async function setup() {
  await readyE2eStageForRun(processEnvironment)
}
