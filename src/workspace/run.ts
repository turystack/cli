import { spawn } from 'node:child_process'
import { resolve } from 'node:path'

import { exists } from './fs.js'

/**
 * Runs a command and, on failure, reports the tail of what it printed.
 *
 * The output is buffered rather than inherited because these commands run under
 * a spinner: interleaving `pnpm install`'s progress with a spinner produces a
 * scrambled terminal, and the only moment the output is worth showing is the
 * moment something failed.
 */
export async function runCommand(
  command: string,
  args: string[],
  workingDirectory: string,
  label: string,
  options: {
    /**
     * Exit codes to treat as success.
     *
     * `biome check --write` answers 1 when it fixed what it could and a finding
     * remains, which is a report rather than a failure — and treating it as one
     * abandoned every subtree after the first, leaving them formatted by
     * nothing at all.
     */
    allow?: number[]
  } = {},
): Promise<void> {
  await new Promise<void>((resolvePromise, reject) => {
    let output = ''
    const child = spawn(command, args, {
      cwd: workingDirectory,
      stdio: [
        'ignore',
        'pipe',
        'pipe',
      ],
    })

    child.stdout?.on('data', (chunk: Buffer) => {
      output += chunk.toString()
    })
    child.stderr?.on('data', (chunk: Buffer) => {
      output += chunk.toString()
    })
    child.on('error', (error) => {
      reject(new Error(`${label} could not start: ${error.message}`))
    })
    child.on('exit', (code) => {
      const succeeded = code === 0
      let allowed = false

      if (!succeeded && code !== null) {
        allowed = options.allow?.includes(code) ?? false
      }

      if (succeeded || allowed) {
        resolvePromise()

        return
      }

      const details = output.trim().split('\n').slice(-16).join('\n')

      reject(
        new Error(
          [
            `${label} failed with exit code ${code ?? 'unknown'}`,
            details,
          ]
            .filter(Boolean)
            .join('\n'),
        ),
      )
    })
  })
}

/**
 * Writes every frontend's `~sdk` from the contract, the AsyncAPI document and
 * the blueprint's API Reference and Events tab: the root `api:generate`, so
 * the CLI and a person run the same thing.
 */
export function generateSdk(root: string): Promise<void> {
  return runCommand(
    'pnpm',
    [
      'api:generate',
    ],
    root,
    'pnpm api:generate',
  )
}

/**
 * Renders `.github/workflows` from `pipeline/pipeline.ts`: the root
 * `pipeline:generate`, run with the generator the repository installed, so
 * what the CLI writes is what `pnpm pipeline:check` expects.
 */
export function generatePipeline(root: string): Promise<void> {
  return runCommand(
    'pnpm',
    [
      'pipeline:generate',
    ],
    root,
    'pnpm pipeline:generate',
  )
}

/**
 * Writes the first migration from the schema (\`pnpm database:generate\`):
 * the tests' global setup applies the migrations to the run's database, and a
 * fresh checkout in CI has nothing else to apply. drizzle-kit only reads the
 * schema here; no database is reached.
 */
export function generateMigrations(root: string): Promise<void> {
  return runCommand(
    'pnpm',
    [
      'database:generate',
    ],
    root,
    'pnpm database:generate',
  )
}

/**
 * Renders the workflows again after a command added a project to
 * `pipeline/pipeline.ts` — when the repository has the generator installed.
 * Answers whether it ran: without an install, the person runs
 * `pnpm pipeline:generate` after `pnpm install`.
 */
export async function regeneratePipeline(root: string): Promise<boolean> {
  const installed = await exists(
    resolve(root, 'node_modules/.bin/turystack-pipeline'),
  )

  if (!installed) {
    return false
  }

  await generatePipeline(root)

  return true
}

/**
 * Installs the whole workspace from its root.
 *
 * A monorepo has one install, run at the root: pnpm resolves every workspace
 * package in one pass and links `workspace:*` specifiers. Installing inside
 * `apps/api` would produce a second, partial lockfile view of the same tree.
 */
export async function installWorkspace(root: string): Promise<void> {
  await runCommand(
    'pnpm',
    [
      'install',
    ],
    root,
    'pnpm install',
  )
}

/** Runs a package script through pnpm's workspace filter, from the root. */
export async function runPackageScript(
  root: string,
  packageDirectory: string,
  script: string,
): Promise<void> {
  await runCommand(
    'pnpm',
    [
      '--filter',
      `./${packageDirectory}`,
      'run',
      script,
    ],
    root,
    `pnpm --filter ./${packageDirectory} run ${script}`,
  )
}
