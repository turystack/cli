import type { GeneratedFiles } from '../../../workspace/fs.js'
import { PNPM_VERSION, REQUIRED_NODE_MAJOR } from '../../../workspace/node.js'
import type { Features } from '../questions/features.js'
import { FLOCI_IMAGE } from './local-aws.js'

// turystack-proof:pattern-data — this file emits a repository as source text.

/** Where a repository declares its pipeline, from its root. */
export const PIPELINE_FILE = 'pipeline/pipeline.ts'

/** `add audience` writes its app above this line. */
export const PIPELINE_APPS_MARKER = '    // turystack:pipeline-apps'

/** `add domain` writes its domain above this line. */
export const PIPELINE_DOMAINS_MARKER = '    // turystack:pipeline-domains'

/** A package the CLI writes would go above this line. */
export const PIPELINE_PACKAGES_MARKER = '    // turystack:pipeline-packages'

/**
 * How an app is delivered, as `@turystack/pipeline` reads it: `api` is the
 * Nest API, `spa` a Vite app, `docs` the blueprint, `workers` the Lambda
 * handlers SST deploys.
 */
export type PipelineAppKind = 'api' | 'docs' | 'spa' | 'workers'

/**
 * The image tags of the tests' services (a domain's database cases, the E2E
 * Tests on the local target): the versions `docker-compose.yml` runs
 * locally. Postgres — no Redis, the sign-ins in progress are rows of it —
 * and Floci, the local AWS a running app always publishes to: declared, the
 * E2E Tests run on the repository's compose (`pnpm docker:up`), where
 * Floci's functions reach Postgres. The tag is the compose's own, so
 * `turystack-pipeline check` holds the two together. DynamoDB is not among
 * them: `turystack add dynamodb` declares it in both.
 */
const SERVICES = {
  floci: FLOCI_IMAGE.slice(FLOCI_IMAGE.indexOf(':') + 1),
  postgres: '16-alpine',
}

/**
 * One app's entry, indented for its place in the `apps` list. The API and
 * every SPA are born with their E2E suite against a stage — the API's over
 * HTTP, a SPA's in a browser — which `turystack-pipeline check` holds to
 * their `test:e2e`, `test:e2e:smoke`, `test:smoke` and `test:e2e:full` scripts, and the blueprint, a
 * `docs` app, has none by default. The workers say `unitTests: false`: their
 * one handler is the library's e-mail consumer, proved by its E2E against the
 * deployed function on a stage (`test:smoke`, `test:e2e:full`).
 */
export function pipelineAppEntry(
  name: string,
  kind: PipelineAppKind,
  flags: {
    e2eTests?: boolean
    unitTests?: boolean
  } = {},
): string {
  return [
    '    {',
    ...(flags.e2eTests === false
      ? [
          '      e2eTests: false,',
        ]
      : []),
    `      kind: '${kind}',`,
    `      name: '${name}',`,
    ...(flags.unitTests === false
      ? [
          '      unitTests: false,',
        ]
      : []),
    '    },',
  ].join('\n')
}

/** One domain's entry, indented for its place in the `domains` list. */
export function pipelineDomainEntry(name: string): string {
  return [
    '    {',
    `      name: '${name}',`,
    '    },',
  ].join('\n')
}

function packageEntry(name: string, unitTests: boolean): string {
  return [
    '    {',
    `      name: '${name}',`,
    ...(unitTests
      ? []
      : [
          '      unitTests: false,',
        ]),
    '    },',
  ].join('\n')
}

/**
 * `pipeline/pipeline.ts`: every project the repository is born with, which
 * `pnpm pipeline:generate` renders into `.github/workflows`. The markers are
 * where `add domain` and `add audience` write theirs, so the file stays the
 * project's own — the CLI only ever adds a line above one.
 */
export function generatePipelineFiles(context: {
  features: Features
  apps: {
    e2eTests?: boolean
    kind: PipelineAppKind
    name: string
    unitTests?: boolean
  }[]
  domains: {
    name: string
  }[]
  packages: {
    name: string
    unitTests: boolean
  }[]
  project: string
}): GeneratedFiles {
  return {
    'pipeline.ts': `import { definePipeline } from '@turystack/pipeline'

/**
 * What CI runs for this repository. \`pnpm pipeline:generate\` renders
 * \`.github/workflows\` from this file: change it here and regenerate, never
 * the YAML — \`pnpm pipeline:check\` fails on any difference, and on a project
 * folder this file does not name. \`turystack add domain\` and
 * \`turystack add audience\` add their project above the markers.
 */
export default definePipeline({
  apps: [
${context.apps.map((app) => pipelineAppEntry(app.name, app.kind, app)).join('\n')}
${PIPELINE_APPS_MARKER}
  ],
  baseBranch: 'main',
  domains: [
${context.domains.map((domain) => pipelineDomainEntry(domain.name)).join('\n')}
${PIPELINE_DOMAINS_MARKER}
  ],
  node: '${REQUIRED_NODE_MAJOR}',
  packages: [
${context.packages.map((entry) => packageEntry(entry.name, entry.unitTests)).join('\n')}
${PIPELINE_PACKAGES_MARKER}
  ],
  pnpm: '${PNPM_VERSION}',
  project: '${context.project}',
  services: {
    floci: '${SERVICES.floci}',
    postgres: '${SERVICES.postgres}',
  },
})
`,
  }
}

export type PipelineServiceEdit =
  | {
      problem: string
    }
  | {
      source: string
    }

/**
 * `pipeline/pipeline.ts` with `name: 'tag'` among its `services` — kept as
 * it is when the service is already declared, at whatever tag, since a tag
 * the project moved is not the CLI's to move back. The entries are written
 * back in key order, the order Biome keeps them in. A block holding a comment
 * is refused rather than rewritten: rebuilding it would drop the comment.
 */
export function declarePipelineService(
  source: string,
  name: string,
  tag: string,
): PipelineServiceEdit {
  const block = /^([ \t]*)services:[ \t]*\{([^}]*)\}/mu.exec(source)

  if (!block) {
    return {
      problem: `no \`services: { … }\` in definePipeline — declare \`services: { ${name}: '${tag}' }\` by hand`,
    }
  }

  const indent = block[1] ?? ''
  const body = block[2] ?? ''
  const entries = [
    ...body.matchAll(/([\w$]+|'[^']*'|"[^"]*")\s*:\s*('[^']*'|"[^"]*")/gu),
  ].map(([, raw = '', value = '']) => ({
    key: raw.replace(/^['"]|['"]$/gu, ''),
    raw,
    value,
  }))

  const declared = entries.some((entry) => entry.key === name)

  if (declared) {
    return {
      source,
    }
  }

  const commented = /\/\/|\/\*/u.test(body)

  if (commented) {
    return {
      problem: `the \`services\` block has a comment the CLI would drop — add \`${name}: '${tag}',\` to it by hand`,
    }
  }

  const lines = [
    ...entries,
    {
      key: name,
      raw: name,
      value: `'${tag}'`,
    },
  ]
    .sort((left, right) => left.key.localeCompare(right.key))
    .map((entry) => `${indent}  ${entry.raw}: ${entry.value},`)
  const rebuilt = `${indent}services: {\n${lines.join('\n')}\n${indent}}`

  return {
    source: `${source.slice(0, block.index)}${rebuilt}${source.slice(block.index + block[0].length)}`,
  }
}
