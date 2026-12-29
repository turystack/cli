import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import type { GeneratedFiles } from '../../../workspace/fs.js'
import type { Features } from '../questions/features.js'
import { templateSources } from './template-sources.js'

// turystack-proof:pattern-data — this file emits a repository as source text.

/** The WebSocket's authorizer, in `apps/workers`: real files, like the screens. */
const REALTIME_TEMPLATE_DIRECTORY = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../../templates/realtime',
)

/** The Lambda's bundle, written by the workers' build: the path `infra.ts` declares. */
export const REALTIME_AUTHORIZER_BUNDLE = 'dist/realtime-authorizer.mjs'

export function realtimeWorkerSources(context: {
  features: Features
  scope: string
}): GeneratedFiles {
  if (!context.features.has('notice_realtime')) {
    return {}
  }

  return templateSources(
    REALTIME_TEMPLATE_DIRECTORY,
    {
      __SCOPE__: context.scope,
    },
    context.features,
  )
}

/** The `realtime` option of either notifications module, on the keys the infra writes. */
export const REALTIME_OPTIONS = `realtime: realtimeOptionsOf({
    REALTIME_EVENTS_ENDPOINT: config.get('REALTIME_EVENTS_ENDPOINT'),
    REALTIME_EVENTS_NAMESPACES: config.get('REALTIME_EVENTS_NAMESPACES'),
    REALTIME_EVENTS_REGION: config.get('REALTIME_EVENTS_REGION'),
  }),`
