import { renderBiomeConfig } from '../../../workspace/biome.js'
import type { GeneratedFiles } from '../../../workspace/fs.js'
import { camelCase, pascalCase } from '../../../workspace/names.js'
import {
  DATABASE_PACKAGE,
  DOMAIN_PACKAGE,
  type PackageSet,
} from '../../create/dependencies.js'
import {
  renderManifest,
  renderPackageBuildTsconfig,
  renderPackageTsconfig,
  sortedRecord,
} from '../../create/templates/tsconfig.js'
import type { DomainOperation } from './operations.js'

// turystack-proof:pattern-data — this file emits a package as source text, so
// the code it contains is data, not this project's own.

/** What crosses domains, and nothing else; the `~` sorts it apart from them. */
export const ORCHESTRATION_DIRECTORY = 'domains/~orchestration'

/** The package's name inside the repository's scope: `@acme/orchestration`. */
export const ORCHESTRATION_NAME = 'orchestration'

/**
 * What the package declares: the database package's own set. A peer one
 * package declares and another does not links two copies of nestjs-database,
 * and a flow's transaction would not reach the use-cases it calls.
 */
export const ORCHESTRATION_PACKAGE: PackageSet = {
  dependencies: DATABASE_PACKAGE.dependencies,
  devDependencies: {
    ...DOMAIN_PACKAGE.devDependencies,
    '@aws-sdk/client-s3':
      DATABASE_PACKAGE.devDependencies['@aws-sdk/client-s3'] ?? '',
  },
  turystack: DATABASE_PACKAGE.turystack,
  turystackDev: DOMAIN_PACKAGE.turystackDev,
}

export const FLOW_IMPORTS_MARKER = '// turystack:flow-imports'
export const FLOWS_MARKER = '  // turystack:flows'
export const FLOW_EXPORTS_MARKER = '// turystack:flow-exports'

export const PROVIDERS_FILE = 'src/support/orchestration.providers.ts'
export const BARREL_FILE = 'src/index.ts'

export type FlowTemplateContext = {
  context: string
  operation: string
  operations: readonly DomainOperation[]
  scope: string
}

/** The flow's class: `place-order` is `PlaceOrderFlow`. */
export function flowClass(operation: string): string {
  return `${pascalCase(operation)}Flow`
}

function flowFolder(context: string, operation: string): string {
  return `flows/${context}/${operation}`
}

/** The lines the barrel and the providers list gain for one flow. */
export function flowRegistration(
  context: string,
  operation: string,
): {
  export: string
  import: string
  provider: string
} {
  const name = flowClass(operation)
  const from = `'@/${flowFolder(context, operation)}/index.js'`

  return {
    export: `export type { ${name}Input, ${name}Options } from ${from}\nexport { ${name} } from ${from}`,
    import: `import { ${name} } from ${from}`,
    provider: `  ${name},`,
  }
}

function importsByDomain(
  operations: readonly DomainOperation[],
  scope: string,
  keyword: 'import' | 'import type',
): string {
  const domains = [
    ...new Set(operations.map((operation) => operation.domain)),
  ].sort()

  return domains
    .map(
      (domain) =>
        `${keyword} { ${operations
          .filter((operation) => operation.domain === domain)
          .map((operation) => operation.className)
          .sort()
          .join(', ')} } from '${scope}/${domain}'`,
    )
    .join('\n')
}

function callOf(operation: DomainOperation): string {
  return `this.${operation.field}.execute(input${operation.takesOptions ? ', options' : ''})`
}

/**
 * One flow: the operations in the order they were named, in one transaction
 * when one of them writes, answering what the last one answers. Its input is
 * what they ask for together — the project narrows it as a fact read by one
 * becomes the input of the next.
 */
export function generateFlowFiles(
  context: FlowTemplateContext,
): GeneratedFiles {
  const { operation, operations, scope } = context
  const folder = flowFolder(context.context, operation)
  const name = flowClass(operation)
  const last = operations[operations.length - 1]

  if (!last) {
    return {}
  }

  const earlier = operations.slice(0, -1)
  const withOptions = operations.filter((entry) => entry.takesOptions)
  const writes = operations.some((entry) => !entry.reads)
  const typesFile = `'@/${folder}/${operation}.types.js'`

  return {
    [`src/${folder}/${operation}.flow.ts`]: `import { Inject, Injectable } from '@nestjs/common'

${writes ? "import { Transactional } from '@turystack/nestjs-database'\n\n" : ''}${importsByDomain(operations, scope, 'import')}

import type { ${name}Input, ${name}Options, ${name}Result } from ${typesFile}

@Injectable()
export class ${name} {
  constructor(
${operations
  .map(
    (entry) =>
      `    @Inject(${entry.className})\n    private readonly ${entry.field}: ${entry.className},`,
  )
  .join('\n')}
  ) {}

${writes ? '  @Transactional()\n' : ''}  async execute(input: ${name}Input, ${withOptions.length > 0 ? 'options' : '_options'}: ${name}Options): Promise<${name}Result> {
${earlier.map((entry) => `    await ${callOf(entry)}`).join('\n')}

    return ${callOf(last)}
  }
}
`,
    [`src/${folder}/${operation}.flow.test.ts`]: `import { describe, expect, it, vi } from 'vitest'

${importsByDomain(operations, scope, 'import type')}

import { ${name} } from '@/${folder}/index.js'

type Input = Parameters<${name}['execute']>[0]
type Options = Parameters<${name}['execute']>[1]

const INPUT = {} as Input
const OPTIONS = {} as Options
const ANSWER = {}

function ${camelCase(operation)}() {
  const order: string[] = []
  const operation = (name: string, answer?: unknown) => ({
    execute: vi.fn(async (..._received: unknown[]) => {
      order.push(name)

      return answer
    }),
  })
${operations
  .map(
    (entry) =>
      `  const ${entry.field} = operation('${entry.field}'${entry === last ? ', ANSWER' : ''})`,
  )
  .join('\n')}

  return {
    flow: new ${name}(
${operations.map((entry) => `      ${entry.field} as unknown as ${entry.className},`).join('\n')}
    ),
    order,
${operations.map((entry) => `    ${entry.field},`).join('\n')}
  }
}

describe('${name}', () => {
  it('runs each operation in order and answers what the last one answers', async () => {
    const { flow, order, ...operations } = ${camelCase(operation)}()

    await expect(flow.execute(INPUT, OPTIONS)).resolves.toBe(ANSWER)
    expect(order).toEqual([
${operations.map((entry) => `      '${entry.field}',`).join('\n')}
    ])
${operations
  .map(
    (entry) =>
      `    expect(operations.${entry.field}.execute).toHaveBeenCalledWith(INPUT${entry.takesOptions ? ', OPTIONS' : ''})`,
  )
  .join('\n')}
  })

  it('stops at the first operation that refuses', async () => {
    const { flow, order, ${operations[0]?.field} } = ${camelCase(operation)}()
    const refusal = new Error('refused')

    ${operations[0]?.field}.execute.mockRejectedValue(refusal)

    await expect(flow.execute(INPUT, OPTIONS)).rejects.toBe(refusal)
    expect(order).toEqual([])
  })
})
`,
    [`src/${folder}/${operation}.types.ts`]: `${importsByDomain(operations, scope, 'import type')}

export type ${name}Input = ${operations
      .map((entry) => `Parameters<${entry.className}['execute']>[0]`)
      .join(' & ')}

export type ${name}Options = ${
      withOptions.length > 0
        ? withOptions
            .map((entry) => `Parameters<${entry.className}['execute']>[1]`)
            .join(' & ')
        : 'Record<string, never>'
    }

export type ${name}Result = Awaited<ReturnType<${last.className}['execute']>>
`,
    [`src/${folder}/index.ts`]: `export { ${name} } from '@/${folder}/${operation}.flow.js'
export type { ${name}Input, ${name}Options, ${name}Result } from ${typesFile}
`,
  }
}

/** The package itself, without a flow: `add flow` writes the first one with it. */
export function generateOrchestrationFiles(context: {
  dependencies: Record<string, string>
  devDependencies: Record<string, string>
  domains: readonly string[]
  scope: string
}): GeneratedFiles {
  const { scope } = context

  return {
    'biome.jsonc': renderBiomeConfig({
      kind: 'backend',
      nested: true,
      scope,
    }),
    'package.json': renderManifest({
      dependencies: sortedRecord({
        ...context.dependencies,
        ...Object.fromEntries(
          context.domains.map((domain) => [
            `${scope}/${domain}`,
            'workspace:*',
          ]),
        ),
      }),
      devDependencies: sortedRecord(context.devDependencies),
      exports: {
        '.': {
          default: './dist/index.js',
          import: './dist/index.js',
          types: './dist/index.d.ts',
        },
      },
      main: './dist/index.js',
      name: `${scope}/${ORCHESTRATION_NAME}`,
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
    'README.md': `# ${scope}/${ORCHESTRATION_NAME}

What crosses domains, and nothing else: each flow is one action that needs
operations of more than one domain. This package depends on the domains; no
domain depends on it.

\`\`\`text
src/
├── flows/{context}/{operation}/   {operation}.flow.ts · types · flow.test · index
├── steps/{context}/{operation}/   {operation}.step.ts — what two flows or more repeat
├── support/orchestration.providers.ts   every flow and step, registered by the API
└── index.ts                       the flows, never a step
\`\`\`

- A flow calls use-cases and orchestrators of any domain, and steps; never
  another flow. A step calls operations only, and is born when a second flow
  would repeat the same lines.
- Neither holds a table, an entity, a rule, a port or a repository. A flow
  reads a fact from one domain and passes it in the input of the next; the
  rule over that fact belongs to the entity of the domain that owns it.
- A flow is \`execute(input, options)\`, in \`@Transactional()\` when every
  write is the database's.

\`turystack add flow <context>/<operation> --calls <domain>/<operation>,…\`
writes the next one and registers it. The API registers them all in
\`OrchestrationModule\`; a worker imports only the flow its handler runs. The
operations a flow calls come from their own domains' modules.
`,
    [BARREL_FILE]: `export { orchestrationProviders } from '@/support/orchestration.providers.js'
${FLOW_EXPORTS_MARKER}
`,
    [PROVIDERS_FILE]: `${FLOW_IMPORTS_MARKER}

export const orchestrationProviders = [
${FLOWS_MARKER}
]
`,
    'tsconfig.build.json': renderPackageBuildTsconfig(
      context.domains.map((domain) => `../${domain}/tsconfig.build.json`),
    ),
    'tsconfig.json': renderPackageTsconfig(),
    // A domain's `dist` reaches packages read from source: `tsconfigPaths`
    // resolves each file's `@/` by the package it lives in, as in the API.
    'vitest.config.ts': `import { mergeConfig } from 'vitest/config'

import { backend } from '@turystack/backend-config/vitest'

export default mergeConfig(
  backend({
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
    'vitest.setup.ts': `import { passThroughTransactions } from '@turystack/nestjs-database/testing'

passThroughTransactions()
`,
  }
}

/** The API's module: every flow, for the controllers to inject. */
export function renderOrchestrationModule(scope: string): string {
  return `import { Global, Module } from '@nestjs/common'

import { orchestrationProviders } from '${scope}/${ORCHESTRATION_NAME}'

@Global()
@Module({
  exports: orchestrationProviders,
  providers: orchestrationProviders,
})
export class OrchestrationModule {}
`
}
