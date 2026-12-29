import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { promisify } from 'node:util'

import { describe, expect, it } from 'vitest'

import { exists, writeFiles } from '../../../workspace/fs.js'
import { DEFAULT_FEATURES } from '../../create/questions/features.js'
import { generateBlueprintFiles } from '../../create/templates/blueprint.js'
import { checkDocsDomain, docsDomainPages, domainPrefix } from './add-domain.js'

const run = promisify(execFile)

async function workspaceWithDocs(): Promise<string> {
  const root = await mkdtemp(resolve(tmpdir(), 'turystack-add-domain-docs-'))

  await writeFiles(
    resolve(root, 'blueprint'),
    generateBlueprintFiles({
      apiUrl: 'http://localhost:3000',
      blueprintPassword: 'codigo',
      devDependencies: {},
      features: DEFAULT_FEATURES,
      project: 'acme',
      sessionSecret: 'x'.repeat(48),
    }),
  )

  return root
}

describe('domainPrefix', () => {
  it.each([
    [
      'iam',
      'IAM',
    ],
    [
      'billing',
      'BIL',
    ],
    [
      'data-transfer',
      'DT',
    ],
    [
      'audit-trail',
      'AT',
    ],
  ])('%s → %s', (name, prefix) => {
    expect(domainPrefix(name)).toBe(prefix)
  })
})

describe('checkDocsDomain', () => {
  it('has nothing to say when the repository has no blueprint', async () => {
    const root = await mkdtemp(resolve(tmpdir(), 'turystack-no-docs-'))

    expect(await checkDocsDomain(root, 'order', 'ORD')).toEqual([])
  })

  it('accepts a new domain in a fresh blueprint app', async () => {
    const root = await workspaceWithDocs()

    expect(await checkDocsDomain(root, 'order', 'ORD')).toEqual([])
  })

  it('refuses a prefix that is not an id', async () => {
    const root = await workspaceWithDocs()
    const problems = await checkDocsDomain(root, 'order', 'ord-1')

    expect(problems.some((problem) => problem.includes('--prefix ord-1'))).toBe(
      true,
    )
  })

  it('writes the pages the way add domain runs the script', async () => {
    const root = await workspaceWithDocs()

    await run(
      process.execPath,
      [
        'blueprint/scripts/new.ts',
        'domain',
        'order',
        'ORD',
      ],
      {
        cwd: root,
      },
    )

    expect(
      await exists(resolve(root, 'blueprint/content/domains/order/index.mdx')),
    ).toBe(true)
    expect(
      await readFile(
        resolve(root, 'blueprint/content/domains/_meta.ts'),
        'utf8',
      ),
    ).toContain("  order: 'Order',\n  // turystack:domains")
    expect(
      await readFile(
        resolve(root, 'blueprint/content/domains/order/index.mdx'),
        'utf8',
      ),
    ).toContain('**Prefixo:** `ORD`.')
  })

  it('leaves a domain the docs already documents alone, and refuses half of one', async () => {
    const root = await workspaceWithDocs()

    // The template ships the pages of IAM: nothing to do.
    expect(await checkDocsDomain(root, 'iam', 'IAM')).toEqual([])
    expect(await docsDomainPages(root, 'iam')).toEqual([
      true,
      true,
    ])

    await rm(resolve(root, 'blueprint/content/domains/iam'), {
      force: true,
      recursive: true,
    })

    expect(
      (await checkDocsDomain(root, 'iam', 'IAM')).some((problem) =>
        problem.includes('exists without its domain'),
      ),
    ).toBe(true)
  })

  it('opens the Data Modelling group only with the first entity', async () => {
    const root = await workspaceWithDocs()

    await run(
      process.execPath,
      [
        'blueprint/scripts/new.ts',
        'domain',
        'order',
        'ORD',
      ],
      {
        cwd: root,
      },
    )

    expect(await docsDomainPages(root, 'order')).toEqual([
      true,
      false,
    ])

    await run(
      process.execPath,
      [
        'blueprint/scripts/new.ts',
        'entity',
        'order',
        'order_item',
      ],
      {
        cwd: root,
      },
    )

    expect(
      await readFile(
        resolve(root, 'blueprint/content/data-modelling/_meta.ts'),
        'utf8',
      ),
    ).toContain("  order: 'Order',\n  // turystack:domains")
    expect(
      await readFile(
        resolve(root, 'blueprint/content/domains/order/_meta.ts'),
        'utf8',
      ),
    ).toContain("'--entities'")
  })
})
