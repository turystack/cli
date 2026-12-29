import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { writeFiles } from '../../../workspace/fs.js'
import { DEFAULT_FEATURES } from '../../create/questions/features.js'
import { generatePipelineFiles } from '../../create/templates/pipeline.js'
import { generateWorkspaceFiles } from '../../create/templates/workspace.js'
import { runAddDynamodb } from './add-dynamodb.js'

const INSTANCE = 48213

/** What `create` writes at the root, and the pipeline declaration. */
const ROOT = generateWorkspaceFiles({
  accessSecret: 'secret',
  apiName: 'api',
  authAppUrl: 'http://auth.acme.localhost:1356',
  devDependencies: {},
  features: DEFAULT_FEATURES,
  instance: INSTANCE,
  origins: [],
  project: 'acme',
})

const PIPELINE =
  generatePipelineFiles({
    apps: [
      {
        kind: 'api',
        name: 'api',
      },
    ],
    domains: [
      {
        name: 'iam',
      },
    ],
    features: DEFAULT_FEATURES,
    packages: [
      {
        name: 'theme',
        unitTests: false,
      },
    ],
    project: 'acme',
  })['pipeline.ts'] ?? ''

const manifest = (name: string, dependencies: Record<string, string>) =>
  `${JSON.stringify(
    {
      dependencies,
      name,
    },
    null,
    2,
  )}\n`

const FILES = [
  'docker-compose.yml',
  '.env',
  '.env.example',
  'pipeline/pipeline.ts',
  'apps/api/package.json',
  'domains/iam/package.json',
  'packages/database/package.json',
  'packages/theme/package.json',
] as const

async function workspace(
  overrides: Record<string, string> = {},
): Promise<string> {
  const root = await mkdtemp(resolve(tmpdir(), 'turystack-add-dynamodb-'))

  await writeFiles(root, {
    '.env': ROOT['.env'] ?? '',
    '.env.example': ROOT['.env.example'] ?? '',
    'apps/api/package.json': manifest('@acme/api', {
      '@turystack/nestjs-database': '^4.2.0',
      '@turystack/nestjs-server': '^1.0.0',
    }),
    'docker-compose.yml': ROOT['docker-compose.yml'] ?? '',
    'domains/iam/package.json': manifest('@acme/iam', {
      // Pinned on purpose: the CLI keeps it.
      '@aws-sdk/lib-dynamodb': '3.900.0',
      '@turystack/nestjs-database': '^4.2.0',
    }),
    'package.json': ROOT['package.json'] ?? '',
    'packages/database/package.json': manifest('@acme/database', {
      '@turystack/nestjs-database': '^4.2.0',
    }),
    'packages/theme/package.json': manifest('@acme/theme', {}),
    'pipeline/pipeline.ts': PIPELINE,
    'pnpm-workspace.yaml': ROOT['pnpm-workspace.yaml'] ?? '',
    ...overrides,
  })

  return root
}

const read = (root: string, path: string) =>
  readFile(resolve(root, path), 'utf8')

async function snapshot(root: string): Promise<Record<string, string>> {
  const files: Record<string, string> = {}

  for (const file of FILES) {
    files[file] = await read(root, file)
  }

  return files
}

function add(root: string) {
  return runAddDynamodb({
    install: false,
    workingDirectory: root,
  })
}

describe('what create leaves out', () => {
  it('starts no DynamoDB and names no DYNAMODB_* variable', () => {
    expect(ROOT['docker-compose.yml']).not.toMatch(
      /^ {2}dynamodb:|dynamodb-local/mu,
    )
    expect(ROOT['.env']).not.toMatch(/DYNAMODB_/u)
    expect(ROOT['.env.example']).not.toMatch(/DYNAMODB_/u)
    expect(PIPELINE).not.toMatch(/dynamodb/iu)
  })
})

describe('runAddDynamodb', () => {
  it('writes the emulator on the instance port + 2, the env, the pipeline service and the SDK clients', async () => {
    const root = await workspace()

    await add(root)

    const compose = await read(root, 'docker-compose.yml')

    expect(compose).toContain(
      [
        '  dynamodb:',
        '    image: amazon/dynamodb-local:2.5.2',
        '    restart: unless-stopped',
        "    command: ['-jar', 'DynamoDBLocal.jar', '-inMemory', '-sharedDb']",
        '    ports:',
        `      - '${INSTANCE + 2}:8000'`,
        '',
        '  # turystack:compose-services',
      ].join('\n'),
    )
    // Under `services:`, never after `volumes:`.
    expect(compose.indexOf('  dynamodb:')).toBeLessThan(
      compose.indexOf('\nvolumes:'),
    )

    for (const file of [
      '.env',
      '.env.example',
    ]) {
      const env = await read(root, file)

      expect(env).toMatch(
        new RegExp(
          `^DYNAMODB_ENDPOINT=http://localhost:${INSTANCE + 2}$`,
          'mu',
        ),
      )
      expect(env).toMatch(/^AWS_REGION=us-east-1$/mu)
    }

    const pipeline = await read(root, 'pipeline/pipeline.ts')

    // In key order, as Biome keeps an object.
    expect(pipeline).toMatch(
      / {2}services: \{\n {4}dynamodb: '2\.5\.2',\n {4}floci: '2\.7\.0-compat',\n {4}postgres: '16-alpine',\n/u,
    )

    const api = JSON.parse(await read(root, 'apps/api/package.json'))
    const iam = JSON.parse(await read(root, 'domains/iam/package.json'))
    const database = JSON.parse(
      await read(root, 'packages/database/package.json'),
    )
    const theme = JSON.parse(await read(root, 'packages/theme/package.json'))

    for (const dependencies of [
      api.dependencies,
      database.dependencies,
    ]) {
      expect(dependencies['@aws-sdk/client-dynamodb']).toBe('^3.1090.0')
      expect(dependencies['@aws-sdk/lib-dynamodb']).toBe('^3.1090.0')
    }

    expect(Object.keys(api.dependencies)).toEqual(
      [
        ...Object.keys(api.dependencies),
      ].sort(),
    )
    expect(iam.dependencies['@aws-sdk/lib-dynamodb']).toBe('3.900.0')
    expect(iam.dependencies['@aws-sdk/client-dynamodb']).toBe('^3.1090.0')
    // A package without the database library gets nothing.
    expect(theme.dependencies).toEqual({})
  })

  it('changes nothing when run a second time', async () => {
    const root = await workspace()

    await add(root)

    const once = await snapshot(root)

    await add(root)

    expect(await snapshot(root)).toEqual(once)
    expect(once['docker-compose.yml']?.split('  dynamodb:')).toHaveLength(2)
    expect(once['.env']?.split('DYNAMODB_ENDPOINT=')).toHaveLength(2)
    expect(once['pipeline/pipeline.ts']?.split('dynamodb:')).toHaveLength(2)
  })

  it('keeps a value the person already set', async () => {
    const root = await workspace({
      '.env': `${ROOT['.env']}DYNAMODB_ENDPOINT=http://localhost:9999\n`,
    })

    await add(root)

    const env = await read(root, '.env')

    expect(env.split('DYNAMODB_ENDPOINT=')).toHaveLength(2)
    expect(env).toContain('DYNAMODB_ENDPOINT=http://localhost:9999')
    expect(env).toMatch(/^AWS_REGION=us-east-1$/mu)
  })

  it('refuses outside a workspace', async () => {
    const outside = await mkdtemp(resolve(tmpdir(), 'turystack-no-workspace-'))

    await expect(add(outside)).rejects.toThrow(
      'Not inside a Turystack monorepo',
    )
  })

  it('writes nothing when a file it edits is not ready', async () => {
    const root = await workspace({
      'docker-compose.yml': (ROOT['docker-compose.yml'] ?? '').replace(
        '  # turystack:compose-services\n',
        '',
      ),
    })
    const before = await snapshot(root)

    await expect(add(root)).rejects.toThrow(
      /Nothing was written: add dynamodb needs these first\.\n.*turystack:compose-services/u,
    )
    expect(await snapshot(root)).toEqual(before)
  })
})
