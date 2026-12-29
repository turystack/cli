import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { renderBiomeConfig } from '../../../workspace/biome.js'
import type { GeneratedFiles } from '../../../workspace/fs.js'
import type { Features } from '../questions/features.js'
import { contactTokensOf, templateSources } from './template-sources.js'
import {
  renderManifest,
  renderPackageBuildTsconfig,
  renderPackageTsconfig,
  sortedRecord,
} from './tsconfig.js'

// turystack-proof:pattern-data — this file emits a package as source text.

/** The source of `domains/audit`, as real files; its `src/` is the package's. */
export const AUDIT_TEMPLATE_DIRECTORY = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../../templates/audit',
)

/** What the workers app gains: the handler that writes the history, and its E2E. */
const AUDIT_WORKERS_TEMPLATE_DIRECTORY = resolve(
  AUDIT_TEMPLATE_DIRECTORY,
  '../audit-workers',
)

export function auditWorkerSources(context: {
  features: Features
  project: string
  scope: string
}): GeneratedFiles {
  if (!context.features.has('audit')) {
    return {}
  }

  return templateSources(
    AUDIT_WORKERS_TEMPLATE_DIRECTORY,
    {
      ...contactTokensOf(context.features),
      __PROJECT__: context.project,
      __SCOPE__: context.scope,
    },
    context.features,
  )
}

/** What the README says of who reads the history, by who owns the data. */
function readersOf(features: Features): string {
  if (!features.has('company')) {
    return 'The backoffice reads it whole; no other application does.'
  }

  const scope = features.has('workspaces')
    ? "the organization of its session — in a workspace, that workspace's and\nthe organization's own"
    : 'the organization of its session'

  return `The backoffice reads it whole; the console reads ${scope}.`
}

/**
 * `domains/audit` — the history: one append-only `audit_event` per catalogued
 * action, written by the worker from the events the other domains publish.
 */
export function generateAuditFiles(context: {
  dependencies: Record<string, string>
  devDependencies: Record<string, string>
  features: Features
  scope: string
}): GeneratedFiles {
  const { features, scope } = context

  return {
    'biome.jsonc': renderBiomeConfig({
      kind: 'backend',
      nested: true,
      scope,
    }),
    'package.json': renderManifest({
      dependencies: sortedRecord(context.dependencies),
      devDependencies: sortedRecord(context.devDependencies),
      exports: {
        '.': {
          default: './dist/index.js',
          import: './dist/index.js',
          types: './dist/index.d.ts',
        },
      },
      main: './dist/index.js',
      name: `${scope}/audit`,
      private: true,
      scripts: {
        alias: 'tsc-alias -p tsconfig.build.json',
        build: 'tsc -b tsconfig.build.json && tsc-alias -p tsconfig.build.json',
        test: 'vitest run',
        'test:coverage': 'vitest run --coverage',
        typecheck: 'tsc --noEmit',
      },
      type: 'module',
      types: './dist/index.d.ts',
      version: '0.0.0',
    }),
    'README.md': `# ${scope}/audit

The history: one append-only \`audit_event\` per action somebody took, written
by the worker from the event the action published. No domain writes here, and
none reads it to decide.

\`\`\`text
audit.module.ts          the history's reads, global (the API)
audit-worker.module.ts   the library's trail over the catalogue (the workers)
entities/audit-event/    the row and the view of it
└── audit-event-catalog/ how each event becomes its row, one file per domain
support/                 the names a row keeps, the codes and the providers
use-cases/audit-event/   list-audit-events/ · get-audit-event/ · record-audit-event/
\`\`\`

${readersOf(features)}

## A new action

1. Add its name to \`AUDIT_EVENT_ACTIONS\` (\`packages/database\`), as
   \`<subject>_<past participle>\`.
2. Declare it in the catalogue of its domain, picking field by field what the
   row keeps: never a password, a code, a token or a document.
3. Write its words in the \`audit\` messages of each application that shows it.
4. Add the operation to the coverage page of the docs,
   \`blueprint/content/domains/audit/operation-coverage.mdx\`:
   \`turystack-proof structure\` refuses a write operation that is not there.
`,
    ...templateSources(
      AUDIT_TEMPLATE_DIRECTORY,
      {
        ...contactTokensOf(features),
        __PRODUCT_CLIENT__: features.has('company') ? 'console' : 'customer',
        __SCOPE__: scope,
      },
      features,
    ),
    'tsconfig.build.json': renderPackageBuildTsconfig([
      '../../packages/database/tsconfig.build.json',
      '../iam/tsconfig.build.json',
    ]),
    'tsconfig.json': renderPackageTsconfig(),
    // IAM's `dist` reaches packages read from source: `tsconfigPaths`
    // resolves each file's `@/` by the package it lives in, as in the API.
    'vitest.config.ts': `import { mergeConfig } from 'vitest/config'

import { backend } from '@turystack/backend-config/vitest'

export default mergeConfig(
  backend({
    globalSetup: [
      './vitest.global.ts',
    ],
    include: [
      'src/**/*.test.ts',
    ],
    setupFiles: [
      './vitest.setup.ts',
    ],
  }),
  {
    resolve: {
      tsconfigPaths: true,
    },
  },
)
`,
    'vitest.global.ts': `import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { testDatabase } from '@turystack/nestjs-testing/database'

const root = path.dirname(fileURLToPath(import.meta.url))

export const { setup, teardown } = testDatabase({
  environmentFile: path.resolve(root, '../../.env'),
  migrationsFolder: path.resolve(root, '../../packages/database/drizzle'),
})
`,
    'vitest.setup.ts': `import { passThroughTransactions } from '@turystack/nestjs-database/testing'

passThroughTransactions()
`,
  }
}
