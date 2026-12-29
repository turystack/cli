import { readdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import { note, outro } from '@clack/prompts'

import { exists, readJson, writeJson } from '../../../workspace/fs.js'
import { insertBefore } from '../../../workspace/markers.js'
import { requireWorkspaceRoot } from '../../../workspace/root.js'
import { installWorkspace, regeneratePipeline } from '../../../workspace/run.js'
import { step } from '../../../workspace/status.js'
import { DYNAMODB_DEPENDENCIES } from '../../create/dependencies.js'
import {
  declarePipelineService,
  PIPELINE_FILE,
} from '../../create/templates/pipeline.js'
import { COMPOSE_SERVICES_MARKER } from '../../create/templates/workspace.js'
import {
  composeDeclaresService,
  DYNAMODB_SERVICE,
  DYNAMODB_TAG,
  dynamodbPort,
  readInstance,
  renderComposeService,
  withDynamodbEnv,
} from './dynamodb-template.js'
import type { AddDynamodbOptions } from './types.js'

const COMPOSE_FILE = 'docker-compose.yml'

const ENV_FILES = [
  '.env',
  '.env.example',
] as const

const DATABASE_LIBRARY = '@turystack/nestjs-database'

/** The folders `pnpm-workspace.yaml` names in a Turystack repository. */
const PACKAGE_GROUPS = [
  'apps',
  'domains',
  'packages',
] as const

type Manifest = {
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  [key: string]: unknown
}

function sorted(record: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(record).sort(([left], [right]) => left.localeCompare(right)),
  )
}

/**
 * Every workspace package that depends on `@turystack/nestjs-database`, as
 * `<group>/<name>`: the packages that resolve the adapter, and so the ones
 * that declare its peers.
 */
async function databasePackages(root: string): Promise<string[]> {
  const found: string[] = []

  for (const group of PACKAGE_GROUPS) {
    const directory = resolve(root, group)
    const groupExists = await exists(directory)

    if (!groupExists) {
      continue
    }

    const entries = await readdir(directory, {
      withFileTypes: true,
    })

    for (const entry of entries) {
      const manifestPath = resolve(directory, entry.name, 'package.json')
      const isPackage = entry.isDirectory() ? await exists(manifestPath) : false

      if (!isPackage) {
        continue
      }

      const manifest = await readJson<Manifest>(manifestPath)
      const dependsOnDatabase =
        DATABASE_LIBRARY in (manifest.dependencies ?? {}) ||
        DATABASE_LIBRARY in (manifest.devDependencies ?? {})

      if (dependsOnDatabase) {
        found.push(`${group}/${entry.name}`)
      }
    }
  }

  return found.sort()
}

/**
 * Adds the SDK clients a manifest lacks and keeps what it has: a version the
 * project pinned on purpose is not the CLI's to move. Answers whether it
 * wrote.
 */
async function addSdkClients(path: string): Promise<boolean> {
  const manifest = await readJson<Manifest>(path)
  const current = manifest.dependencies ?? {}
  const missing = Object.keys(DYNAMODB_DEPENDENCIES).filter(
    (name) => !(name in current),
  )

  if (missing.length === 0) {
    return false
  }

  await writeJson(path, {
    ...manifest,
    dependencies: sorted({
      ...DYNAMODB_DEPENDENCIES,
      ...current,
    }),
  })

  return true
}

async function readIfExists(path: string): Promise<string | undefined> {
  const found = await exists(path)

  return found ? await readFile(path, 'utf8') : undefined
}

/**
 * `turystack add dynamodb`: DynamoDB is not part of what `create` writes —
 * nothing generated uses it — and this puts back everything a repository
 * needs to run a table on the DynamoDB adapter of `@turystack/nestjs-database`:
 * the emulator in `docker-compose.yml`, `DYNAMODB_ENDPOINT` (and the SDK's
 * region) in `.env` and `.env.example`, the service in `pipeline/pipeline.ts`
 * (so a domain's database cases meet it in CI), and the AWS SDK clients in every
 * package that depends on the library. Running it twice changes nothing.
 */
export async function runAddDynamodb(
  options: AddDynamodbOptions,
): Promise<void> {
  const root = await requireWorkspaceRoot(options.workingDirectory)
  const composePath = resolve(root, COMPOSE_FILE)
  const pipelinePath = resolve(root, PIPELINE_FILE)

  // Every file this command edits is checked before any is written, as the
  // other `add` commands do: a failure leaves nothing behind.
  const problems: string[] = []
  const compose = await readIfExists(composePath)
  const pipeline = await readIfExists(pipelinePath)
  const env = await readIfExists(resolve(root, '.env'))
  const exampleEnv = await readIfExists(resolve(root, '.env.example'))
  const composeHasService = compose ? composeDeclaresService(compose) : false

  if (compose === undefined) {
    problems.push(
      `${composePath}: not found — the services the repository runs`,
    )
  } else if (
    !(composeHasService || compose.includes(COMPOSE_SERVICES_MARKER))
  ) {
    problems.push(
      `${composePath}: ${COMPOSE_SERVICES_MARKER.trim()} — the end of \`services:\`, where the emulator is written; put the marker back or add the service by hand`,
    )
  }

  const instance = readInstance(compose ?? '', env ?? exampleEnv)

  if (instance === undefined) {
    problems.push(
      `${composePath}: no instance number — neither \`name: <project>-<5 digits>\` nor DATABASE_PORT in .env, which the emulator's port is derived from`,
    )
  }

  const pipelineEdit = pipeline
    ? declarePipelineService(pipeline, DYNAMODB_SERVICE, DYNAMODB_TAG)
    : undefined

  if (pipelineEdit === undefined) {
    problems.push(`${pipelinePath}: not found — what CI runs`)
  } else if ('problem' in pipelineEdit) {
    problems.push(`${pipelinePath}: ${pipelineEdit.problem}`)
  }

  const packages = await databasePackages(root)

  if (packages.length === 0) {
    problems.push(
      `${root}: no package depends on ${DATABASE_LIBRARY} — the library whose DynamoDB adapter this sets up`,
    )
  }

  if (problems.length > 0 || instance === undefined || !pipelineEdit) {
    throw new Error(
      [
        'Nothing was written: add dynamodb needs these first.',
        ...problems.map((problem) => `  ${problem}`),
      ].join('\n'),
    )
  }

  const written: string[] = []
  const kept: string[] = []

  await step(
    {
      done: 'DynamoDB declared',
      failed: 'Could not add DynamoDB',
      start: 'Declaring DynamoDB local',
    },
    async () => {
      if (composeHasService) {
        kept.push(COMPOSE_FILE)
      } else {
        await insertBefore(
          composePath,
          COMPOSE_SERVICES_MARKER,
          renderComposeService(instance),
          'the dynamodb service',
        )
        written.push(COMPOSE_FILE)
      }

      for (const file of ENV_FILES) {
        const path = resolve(root, file)
        const next = withDynamodbEnv((await readIfExists(path)) ?? '', instance)

        if (next === undefined) {
          kept.push(file)
          continue
        }

        await writeFile(path, next, 'utf8')
        written.push(file)
      }

      if ('source' in pipelineEdit && pipelineEdit.source !== pipeline) {
        await writeFile(pipelinePath, pipelineEdit.source, 'utf8')
        written.push(PIPELINE_FILE)
      } else {
        kept.push(PIPELINE_FILE)
      }

      for (const entry of packages) {
        const manifest = `${entry}/package.json`
        const added = await addSdkClients(resolve(root, manifest))

        if (added) {
          written.push(manifest)
        } else {
          kept.push(manifest)
        }
      }
    },
  )

  const manifestsChanged = written.some((file) => file.endsWith('package.json'))

  if (options.install && manifestsChanged) {
    await step(
      {
        done: 'Workspace linked',
        failed: 'Dependency installation failed',
        start: 'Linking the workspace with pnpm',
      },
      () => installWorkspace(root),
    )
  }

  const pipelineChanged = written.includes(PIPELINE_FILE)
  const pipelineGenerated = pipelineChanged
    ? await step(
        {
          done: 'Pipeline regenerated',
          failed: 'Could not regenerate the pipeline',
          start: 'Rendering .github/workflows from pipeline/pipeline.ts',
        },
        () => regeneratePipeline(root),
      )
    : false

  note(
    [
      `Compose    ${DYNAMODB_SERVICE} · amazon/dynamodb-local:${DYNAMODB_TAG} on localhost:${dynamodbPort(instance)}`,
      `Env        DYNAMODB_ENDPOINT=http://localhost:${dynamodbPort(instance)} · AWS_REGION in .env and .env.example`,
      `Pipeline   ${
        pipelineChanged
          ? pipelineGenerated
            ? `${PIPELINE_FILE} · services.${DYNAMODB_SERVICE} · workflows regenerated`
            : `${PIPELINE_FILE} · services.${DYNAMODB_SERVICE} · run pnpm install && pnpm pipeline:generate to render the workflows`
          : `${PIPELINE_FILE} already declares ${DYNAMODB_SERVICE}`
      }`,
      `SDK        ${Object.keys(DYNAMODB_DEPENDENCIES).join(' · ')} in ${packages.join(' · ')}`,
      ...(written.length > 0
        ? [
            `Written    ${written.join(', ')}`,
          ]
        : []),
      ...(kept.length > 0
        ? [
            `Kept       ${kept.join(', ')} — already there`,
          ]
        : []),
    ].join('\n'),
    written.length > 0 ? 'DynamoDB added' : 'DynamoDB was already there',
  )

  outro(
    "Next: pnpm docker:up, then register DatabaseModule with adapter: 'dynamodb' (region AWS_REGION, endpoint DYNAMODB_ENDPOINT) where a table lives on it — @turystack/nestjs-database › 'dynamodb'.",
  )
}
