import { readdirSync } from 'node:fs'
import path from 'node:path'
import { env as processEnvironment } from 'node:process'

import type { E2eProject } from '@turystack/nestjs-testing/e2e/vitest'

/**
 * The waves of the run by domain, in order: the domains of a wave run
 * together and share its workers; the next wave starts when the last file of
 * this one ends. A domain with a suite and no wave here runs in one more wave
 * after these (`e2eWaves`), and the workers' handlers last.
 */
export const E2E_WAVES: readonly (readonly string[])[] = [
  [
    'iam',
  ],
]

const SUITE_DIRECTORY = path.resolve(import.meta.dirname, '..')

/** The folders of `e2e/` whose own folders are no domains: the helpers, and the test audience, which runs with IAM. */
const NOT_AN_AUDIENCE = [
  'support',
  'test',
]

function foldersOf(directory: string): string[] {
  return readdirSync(directory, {
    withFileTypes: true,
  })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
}

/** The declared waves, then one with every domain that has a suite and no wave: none is left out of the run. */
export function e2eWaves(
  directory: string = SUITE_DIRECTORY,
): readonly (readonly string[])[] {
  const declared = new Set(E2E_WAVES.flat())
  const audiences = foldersOf(directory).filter(
    (name) => !NOT_AN_AUDIENCE.includes(name),
  )
  const found = audiences.flatMap((audience) =>
    foldersOf(path.join(directory, audience)),
  )
  const undeclared = [
    ...new Set(found),
  ]
    .filter((name) => !declared.has(name))
    .sort()

  return undeclared.length === 0
    ? E2E_WAVES
    : [
        ...E2E_WAVES,
        undeclared,
      ]
}

/** A whole number of files asked for by a variable, else the default. */
function workersAsked(value: string | undefined, fallback: number): number {
  const asked = Number(value)
  const isWhole = Number.isInteger(asked)

  return isWhole && asked > 0 ? asked : fallback
}

/** Files side by side in a wave: `E2E_WAVE_WORKERS`, else 5. */
export function waveWorkers(
  environment: Record<string, string | undefined> = processEnvironment,
): number {
  return workersAsked(environment.E2E_WAVE_WORKERS, 5)
}

/** Handlers invoked side by side on the emulator: `E2E_WORKERS_WORKERS`, else 2. */
function handlerWorkers(
  environment: Record<string, string | undefined>,
): number {
  return workersAsked(environment.E2E_WORKERS_WORKERS, 2)
}

const LOCAL_HOSTS = [
  '127.0.0.1',
  'localhost',
]

function isLocalUrl(url: string): boolean {
  const parsable = URL.canParse(url)
  const host = parsable ? new URL(url).hostname : ''

  return LOCAL_HOSTS.includes(host)
}

/**
 * The workers' project reaches only the emulator: the same refusal as the
 * workers' own config — a run whose shell carries an AWS profile or session
 * stops before its setup; the keys and endpoint are the emulator's.
 */
function emulatorEnvironment(
  environment: Record<string, string | undefined>,
): Record<string, string> {
  const endpoint = `http://127.0.0.1:${environment.FLOCI_PORT ?? '__FLOCI_PORT__'}`
  const lambda = environment.AWS_ENDPOINT_URL_LAMBDA
  const lambdaIsLocal = isLocalUrl(lambda ?? endpoint)
  const unprofiled =
    environment.AWS_PROFILE === undefined &&
    environment.AWS_DEFAULT_PROFILE === undefined &&
    environment.AWS_SESSION_TOKEN === undefined

  if (!unprofiled || !lambdaIsLocal) {
    throw new Error(
      'the workers E2E runs only on the local emulator: AWS_PROFILE, AWS_DEFAULT_PROFILE and AWS_SESSION_TOKEN unset, AWS_ENDPOINT_URL_LAMBDA local when set — run it with the pnpm scripts, which unset them',
    )
  }

  return {
    AWS_ACCESS_KEY_ID: 'test',
    AWS_CONFIG_FILE: '/dev/null',
    AWS_EC2_METADATA_DISABLED: 'true',
    AWS_ENDPOINT_URL: endpoint,
    AWS_REGION: 'us-east-1',
    AWS_SECRET_ACCESS_KEY: 'test',
    AWS_SHARED_CREDENTIALS_FILE: '/dev/null',
    WORKERS_STAGE: 'e2e',
  }
}

/**
 * The suite by domain: each domain's files under every audience
 * (`e2e/<audience>/<domain>/`), the sweep of each audience's access and the
 * test audience's own files with IAM, then the workers' handlers (`apps/workers/e2e`) on the same stage and run.
 */
export function e2eDomainProjects(
  environment: Record<string, string | undefined> = processEnvironment,
): E2eProject[] {
  const workers = waveWorkers(environment)
  const waves = e2eWaves()
  const domains = waves.flatMap((wave, group) =>
    wave.map(
      (name): E2eProject => ({
        group,
        include: [
          `e2e/*/${name}/**/*.e2e.test.ts`,
          ...(name === 'iam'
            ? [
                'e2e/*/access.e2e.test.ts',
                'e2e/test/**/*.e2e.test.ts',
              ]
            : []),
        ],
        maxWorkers: workers,
        name,
      }),
    ),
  )

  return [
    ...domains,
    {
      env: emulatorEnvironment(environment),
      group: waves.length,
      include: [
        'e2e/**/*.e2e.test.ts',
      ],
      maxWorkers: handlerWorkers(environment),
      name: 'workers',
      root: '../workers',
    },
  ]
}
