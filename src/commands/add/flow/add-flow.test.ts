import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { exists, writeFiles } from '../../../workspace/fs.js'
import { runAddFlow } from './add-flow.js'
import type { AddFlowOptions } from './types.js'

const PACKAGE = 'domains/~orchestration'
const FLOW = `${PACKAGE}/src/flows/order/create-order`

function useCase(domain: string, name: string, execute: string) {
  const className = `${name
    .split('-')
    .map((word) => `${word[0]?.toUpperCase()}${word.slice(1)}`)
    .join('')}UseCase`

  return {
    [`domains/${domain}/src/index.ts`]: `export { ${className} } from '@/use-cases/x/${name}/index.js'\n`,
    [`domains/${domain}/src/use-cases/x/${name}/${name}.use-case.ts`]: `export class ${className} {\n  ${execute} {}\n}\n`,
  }
}

async function workspace(files: Record<string, string> = {}): Promise<string> {
  const root = await mkdtemp(resolve(tmpdir(), 'turystack-add-flow-'))

  await writeFiles(root, {
    'apps/api/package.json':
      '{ "dependencies": { "@acme/iam": "workspace:*" } }',
    'apps/api/src/app.module.ts': `import { Module } from '@nestjs/common'

import { IamDomainModule } from '@/modules/domains/iam.module.js'
import { SessionLedger } from '@/oauth/session-ledger.js'

@Module({
  imports: [
    IamDomainModule,
    // turystack:modules
  ],
  providers: [
    SessionLedger,
  ],
})
export class AppModule {}
`,
    'apps/api/tsconfig.build.json': '{}',
    'apps/workers/package.json': '{}',
    'apps/workers/tsconfig.build.json': '{}',
    'package.json': '{ "name": "acme" }',
    'packages/database/package.json': '{}',
    'pipeline/pipeline.ts':
      'export default {\n  domains: [\n    // turystack:pipeline-domains\n  ],\n}\n',
    'pnpm-workspace.yaml': "packages:\n  - 'domains/*'\n",
    'tsconfig.json': '{ "files": [], "references": [] }',
    ...useCase(
      'iam',
      'get-organization',
      'async execute(input: Input, options: Options)',
    ),
    ...useCase('billing', 'create-order', 'async execute(input: Input)'),
    ...files,
  })

  return root
}

const run = (root: string, options: Partial<AddFlowOptions> = {}) =>
  runAddFlow({
    calls: [
      'iam/get-organization',
      'billing/create-order',
    ],
    context: 'order',
    install: false,
    operation: 'create-order',
    workingDirectory: root,
    ...options,
  })

const read = (root: string, path: string) =>
  readFile(resolve(root, path), 'utf8')

describe('runAddFlow', () => {
  it('brings the package with the first flow, linked to the API, the workers and the pipeline', async () => {
    const root = await workspace()

    await run(root)

    const manifest = JSON.parse(await read(root, `${PACKAGE}/package.json`))
    const build = JSON.parse(await read(root, `${PACKAGE}/tsconfig.build.json`))
    const appModule = await read(root, 'apps/api/src/app.module.ts')

    expect(manifest.name).toBe('@acme/orchestration')
    expect(manifest.dependencies).toMatchObject({
      '@acme/billing': 'workspace:*',
      '@acme/iam': 'workspace:*',
    })
    expect(build.references).toEqual([
      {
        path: '../billing/tsconfig.build.json',
      },
      {
        path: '../iam/tsconfig.build.json',
      },
    ])
    expect(appModule).toContain(
      "import { IamDomainModule } from '@/modules/domains/iam.module.js'\nimport { OrchestrationModule } from '@/modules/domains/orchestration.module.js'\nimport { SessionLedger }",
    )
    expect(appModule).toContain(
      '    OrchestrationModule,\n    // turystack:modules',
    )
    expect(
      await exists(
        resolve(root, 'apps/api/src/modules/domains/orchestration.module.ts'),
      ),
    ).toBe(true)
    for (const app of [
      'api',
      'workers',
    ]) {
      expect(await read(root, `apps/${app}/package.json`)).toContain(
        '"@acme/orchestration": "workspace:*"',
      )
      expect(await read(root, `apps/${app}/tsconfig.build.json`)).toContain(
        '../../domains/~orchestration/tsconfig.build.json',
      )
    }
    expect(await read(root, 'pipeline/pipeline.ts')).toContain(
      "name: '~orchestration',",
    )
    expect(await read(root, 'tsconfig.json')).toContain(
      './domains/~orchestration/tsconfig.build.json',
    )
  })

  it('writes the flow over the operations it names, passing options only where they are taken', async () => {
    const root = await workspace()

    await run(root)

    const flow = await read(root, `${FLOW}/create-order.flow.ts`)

    expect(flow).toContain('export class CreateOrderFlow {')
    expect(flow).toContain('  @Transactional()\n')
    expect(flow).toContain(
      'await this.getOrganizationUseCase.execute(input, options)',
    )
    expect(flow).toContain('return this.createOrderUseCase.execute(input)')
    expect(await read(root, `${FLOW}/create-order.flow.test.ts`)).toContain(
      "describe('CreateOrderFlow'",
    )
    expect(
      await read(root, `${PACKAGE}/src/support/orchestration.providers.ts`),
    ).toContain('  CreateOrderFlow,\n  // turystack:flows')
    expect(await read(root, `${PACKAGE}/src/index.ts`)).toContain(
      "export { CreateOrderFlow } from '@/flows/order/create-order/index.js'",
    )
  })

  it('opens no transaction when every operation reads', async () => {
    const root = await workspace(
      useCase('billing', 'list-orders', 'async execute(input: Input)'),
    )

    await run(root, {
      calls: [
        'iam/get-organization',
        'billing/list-orders',
      ],
      operation: 'list-orders',
    })

    expect(
      await read(
        root,
        `${PACKAGE}/src/flows/order/list-orders/list-orders.flow.ts`,
      ),
    ).not.toContain('Transactional')
  })

  it('adds the second flow to the package, keeps the first and registers the API once', async () => {
    const root = await workspace(
      useCase('catalog', 'get-product', 'async execute(input: Input)'),
    )

    await run(root)
    await run(root, {
      calls: [
        'catalog/get-product',
        'billing/create-order',
      ],
      operation: 'renew-order',
    })

    const providers = await read(
      root,
      `${PACKAGE}/src/support/orchestration.providers.ts`,
    )
    const appModule = await read(root, 'apps/api/src/app.module.ts')

    expect(providers).toContain('  CreateOrderFlow,\n  RenewOrderFlow,\n')
    expect(await read(root, `${PACKAGE}/package.json`)).toContain(
      '"@acme/catalog": "workspace:*"',
    )
    expect(await read(root, `${PACKAGE}/tsconfig.build.json`)).toContain(
      '../catalog/tsconfig.build.json',
    )
    expect(appModule.match(/OrchestrationModule,/gu)).toHaveLength(1)
  })

  it.each([
    [
      'operations of one domain',
      [
        'iam/get-organization',
      ],
      'two domains or more',
    ],
    [
      'an operation that is not there',
      [
        'iam/get-organization',
        'billing/pay-order',
      ],
      'domains/billing has no operation pay-order — it has create-order',
    ],
    [
      'a domain that is not there',
      [
        'iam/get-organization',
        'stock/get-item',
      ],
      'domains/stock is not a domain',
    ],
    [
      'the package itself',
      [
        'iam/get-organization',
        '~orchestration/create-order',
      ],
      'is not a domain',
    ],
  ])('refuses %s, before writing anything', async (_, calls, message) => {
    const root = await workspace()

    await expect(
      run(root, {
        calls,
      }),
    ).rejects.toThrow(message)
    expect(await exists(resolve(root, PACKAGE))).toBe(false)
  })

  it('refuses an operation its domain does not publish, and a seam that is gone', async () => {
    const root = await workspace({
      'domains/billing/src/index.ts': 'export {}\n',
    })

    await expect(run(root)).rejects.toThrow(
      'domains/billing/src/index.ts does not export CreateOrderUseCase',
    )

    const withoutSeam = await workspace({
      'pipeline/pipeline.ts': 'export default {}\n',
    })

    await expect(run(withoutSeam)).rejects.toThrow(
      '// turystack:pipeline-domains',
    )
    expect(await exists(resolve(withoutSeam, PACKAGE))).toBe(false)
  })
})
