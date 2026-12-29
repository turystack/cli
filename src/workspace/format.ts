import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'

import { importGroups } from './biome.js'
import { exists } from './fs.js'
import { runCommand } from './run.js'

const require = createRequire(import.meta.url)

export type ConfigKind = 'backend' | 'frontend'

const SOURCE_CONFIG: Record<ConfigKind, string> = {
  backend: 'backend-config/biome.json',
  frontend: 'frontend-config/biome.json',
}

const SCAFFOLD_CONFIG: Record<ConfigKind, string> = {
  backend: 'biome.scaffold.json',
  frontend: 'biome.web-scaffold.json',
}

const INSTALLED_CONFIG: Record<ConfigKind, string> = {
  backend: 'node_modules/@turystack/backend-config/biome.json',
  frontend: 'node_modules/@turystack/frontend-config/biome.json',
}

/**
 * Picks the Biome config that can actually resolve right now.
 *
 * `undefined` means "let Biome find it", and that is the answer whenever the
 * workspace has its dependencies: the repository's own configs sit at the right
 * depth, so `packages/exceptions` is formatted by the root config and
 * `apps/auth` by its own — with the includes, assists and plugins the project
 * will actually be checked against.
 *
 * Pointing `--config-path` at the installed config package instead is what the
 * scaffold used to do, and it formatted nothing: the `files.includes` inside
 * that config are read relative to the folder holding it, so `**\/src\/**\/*`
 * matched paths under `node_modules` and never a line of generated code.
 *
 * The fallbacks are for the moment before `pnpm install`: the Turystack source,
 * then the copy this CLI ships.
 */
export async function resolveBiomeConfig(
  target: string,
  workspaceRoot: string,
  localRoot: string | undefined,
  cliDirectory: string,
  kind: ConfigKind,
): Promise<string | undefined> {
  // The subtree first. pnpm installs a package where it is declared, so
  // `@turystack/frontend-config` lives under `apps/auth/node_modules` and never
  // at the repository root — probing only the root answered "not installed" for
  // every frontend package and quietly formatted them with the fallback.
  for (const candidate of [
    target,
    workspaceRoot,
  ]) {
    const installed = await exists(resolve(candidate, INSTALLED_CONFIG[kind]))

    if (installed) {
      return undefined
    }
  }

  if (localRoot) {
    const source = resolve(localRoot, SOURCE_CONFIG[kind])

    const sourceExists = await exists(source)

    if (sourceExists) {
      return source
    }
  }

  return resolve(cliDirectory, SCAFFOLD_CONFIG[kind])
}

/**
 * A fallback config with the repository's own import order.
 *
 * The fallbacks — the Turystack source config, or the copy this CLI ships —
 * order imports for `@repo`, or not at all, while the repository's own
 * `biome.jsonc` orders them for its scope (`@turystack/**`, then
 * `@acme/**`). Formatting with the fallback as it is left every file that
 * imports both in the order the repository's check then refuses: 14
 * `organizeImports` errors on a `create --skip-install`. The copy carries the
 * scoped groups instead; `files.includes` are `**`-anchored, so it formats the
 * same files from wherever it is written.
 */
export async function scopedFallbackConfig(
  configPath: string,
  kind: ConfigKind,
  scope: string,
): Promise<Record<string, unknown>> {
  const config = JSON.parse(await readFile(configPath, 'utf8')) as Record<
    string,
    unknown
  >
  const assist = (config.assist ?? {}) as Record<string, unknown>
  const actions = (assist.actions ?? {}) as Record<string, unknown>
  const source = (actions.source ?? {}) as Record<string, unknown>

  return {
    ...config,
    assist: {
      ...assist,
      actions: {
        ...actions,
        source: {
          ...source,
          organizeImports: {
            level: 'on',
            options: {
              groups: importGroups(kind, scope),
            },
          },
        },
      },
    },
  }
}

/**
 * Formats one generated subtree.
 *
 * It runs against the written directory rather than the whole workspace: a
 * repository-wide pass would reformat packages this command never touched, and
 * would fail on a nested config whose dependencies are not installed yet.
 *
 * With a fallback config (`configPath`) and the repository's `scope`, it
 * formats with a temporary copy that orders imports for that scope, removed
 * when it is done.
 */
export async function formatDirectory(
  target: string,
  configPath: string | undefined,
  scoped?: {
    kind: ConfigKind
    scope: string
  },
): Promise<void> {
  if (!configPath) {
    await formatWithOwnConfig(target)

    return
  }

  if (!scoped) {
    await runBiome(target, configPath)

    return
  }

  const directory = await mkdtemp(resolve(tmpdir(), 'turystack-biome-'))

  try {
    const path = resolve(directory, 'biome.json')

    await writeFile(
      path,
      `${JSON.stringify(await scopedFallbackConfig(configPath, scoped.kind, scoped.scope), null, 2)}\n`,
      'utf8',
    )
    await runBiome(target, path)
  } finally {
    await rm(directory, {
      force: true,
      recursive: true,
    })
  }
}

/** The config Biome would find from `target`: the nearest one, going up. */
async function nearestConfig(target: string): Promise<string | undefined> {
  let directory = target

  while (true) {
    const path = resolve(directory, 'biome.jsonc')
    const found = await exists(path)

    if (found) {
      return path
    }

    const parent = dirname(directory)

    if (parent === directory) {
      return undefined
    }

    directory = parent
  }
}

const PLUGINS = /"plugins": \[[^\]]*\],?\s*/u

/**
 * Biome runs every GritQL plugin even with the linter off, and a domain of
 * eight hundred files took minutes. The pass reads a copy of the repository's
 * config without them, written beside it so its globs and its `extends`
 * resolve the same, and removed when it is done.
 */
async function formatWithOwnConfig(target: string): Promise<void> {
  const config = await nearestConfig(target)

  if (!config) {
    await runBiome(target, undefined)

    return
  }

  const withoutPlugins = resolve(dirname(config), 'biome.format.jsonc')

  await writeFile(
    withoutPlugins,
    (await readFile(config, 'utf8')).replace(PLUGINS, ''),
    'utf8',
  )

  try {
    await runBiome(target, withoutPlugins)
  } finally {
    await rm(withoutPlugins)
  }
}

async function runBiome(
  target: string,
  configPath: string | undefined,
): Promise<void> {
  const biomePackage = require.resolve('@biomejs/biome/package.json')
  const biomeExecutable = resolve(dirname(biomePackage), 'bin/biome')

  // One pass, linter off: the formatter and the import order are all this
  // step writes. The lint rules and their plugins are the gates' to run.
  // `check --write` exits 1 when a finding it cannot fix remains, which is a
  // report rather than a failure — and treating it as one used to abandon
  // every subtree after the first, leaving them formatted by nothing.
  await runCommand(
    process.execPath,
    [
      biomeExecutable,
      'check',
      '--write',
      '--linter-enabled=false',
      ...(configPath
        ? [
            '--config-path',
            configPath,
          ]
        : []),
      '.',
    ],
    target,
    'Biome check',
    {
      allow: [
        1,
      ],
    },
  )
}
