import { relative, resolve, sep } from 'node:path'
import process from 'node:process'

import { exists } from './fs.js'

/**
 * Every Turystack package the CLI can put in a generated manifest.
 *
 * `directory` is the folder inside the Turystack source root, used by
 * `--local-root` links; `version` is the published range a project gets by
 * default. The pair is kept in one table because they answer the same question, and because a package
 * present in one map and missing from the other used to fail only at the moment
 * the other mode was chosen.
 *
 * `packages.test.ts` compares `version` against the source root when it is
 * reachable, so a published bump that never reaches this table is a failing
 * test rather than a project that installs a version nobody published.
 */
export const TURYSTACK_PACKAGES: Record<
  string,
  {
    directory: string
    version: string
  }
> = {
  '@turystack/backend-config': {
    directory: 'backend-config',
    version: '1.8.1',
  },
  '@turystack/config': {
    directory: 'config',
    version: '1.3.0',
  },
  '@turystack/entity': {
    directory: 'entity',
    version: '1.1.1',
  },
  '@turystack/exceptions': {
    directory: 'exceptions',
    version: '1.2.1',
  },
  '@turystack/fields': {
    directory: 'fields',
    version: '1.1.1',
  },
  '@turystack/frontend-config': {
    directory: 'frontend-config',
    version: '1.8.2',
  },
  '@turystack/i18n': {
    directory: 'i18n',
    version: '1.1.1',
  },
  '@turystack/infra': {
    directory: 'infra',
    version: '2.9.0',
  },
  '@turystack/native-i18n': {
    directory: 'native-i18n',
    version: '1.1.0',
  },
  // The theme package reads its converter (`theme-from-css`).
  '@turystack/native-ui': {
    directory: 'native-ui',
    version: '1.0.1',
  },
  '@turystack/nestjs-access': {
    directory: 'nestjs-access',
    version: '1.5.1',
  },
  '@turystack/nestjs-ai': {
    directory: 'nestjs-ai',
    version: '1.0.1',
  },
  '@turystack/nestjs-audit': {
    directory: 'nestjs-audit',
    version: '1.1.0',
  },
  '@turystack/nestjs-cache': {
    directory: 'nestjs-cache',
    version: '2.1.0',
  },
  '@turystack/nestjs-config': {
    directory: 'nestjs-config',
    version: '1.3.1',
  },
  '@turystack/nestjs-context': {
    directory: 'nestjs-context',
    version: '1.6.0',
  },
  '@turystack/nestjs-database': {
    directory: 'nestjs-database',
    version: '5.1.0',
  },
  '@turystack/nestjs-events': {
    directory: 'nestjs-events',
    version: '3.2.3',
  },
  '@turystack/nestjs-http': {
    directory: 'nestjs-http',
    version: '1.1.1',
  },
  '@turystack/nestjs-i18n': {
    directory: 'nestjs-i18n',
    version: '1.1.1',
  },
  '@turystack/nestjs-idempotency': {
    directory: 'nestjs-idempotency',
    version: '2.0.1',
  },
  '@turystack/nestjs-lock': {
    directory: 'nestjs-lock',
    version: '2.0.1',
  },
  '@turystack/nestjs-logger': {
    directory: 'nestjs-logger',
    version: '1.2.1',
  },
  '@turystack/nestjs-notifications': {
    directory: 'nestjs-notifications',
    version: '1.2.0',
  },
  '@turystack/nestjs-oauth': {
    directory: 'nestjs-oauth',
    version: '1.3.2',
  },
  '@turystack/nestjs-observability': {
    directory: 'nestjs-observability',
    version: '1.1.1',
  },
  '@turystack/nestjs-rate-limit': {
    directory: 'nestjs-rate-limit',
    version: '2.0.1',
  },
  '@turystack/nestjs-resilience': {
    directory: 'nestjs-resilience',
    version: '1.2.1',
  },
  '@turystack/nestjs-search': {
    directory: 'nestjs-search',
    version: '1.0.1',
  },
  '@turystack/nestjs-server': {
    directory: 'nestjs-server',
    version: '1.5.2',
  },
  // The registry default installs it once its CI has published a version.
  '@turystack/nestjs-serverless': {
    directory: 'nestjs-serverless',
    version: '0.0.0',
  },
  '@turystack/nestjs-social-auth': {
    directory: 'nestjs-social-auth',
    version: '1.3.0',
  },
  '@turystack/nestjs-storage': {
    directory: 'nestjs-storage',
    version: '1.2.1',
  },
  '@turystack/nestjs-testing': {
    directory: 'nestjs-testing',
    version: '2.0.1',
  },
  '@turystack/openapi-sdk': {
    directory: 'openapi-sdk',
    version: '1.1.0',
  },
  '@turystack/pipeline': {
    directory: 'pipeline',
    version: '2.5.0',
  },
  '@turystack/proof-mode-gates': {
    directory: 'proof-mode-gates',
    version: '3.12.0',
  },
  '@turystack/query-dsl': {
    directory: 'query-dsl',
    version: '1.2.2',
  },
  '@turystack/react-hooks': {
    directory: 'react-hooks',
    version: '1.3.1',
  },
  '@turystack/react-i18n': {
    directory: 'react-i18n',
    version: '1.2.1',
  },
  '@turystack/react-icons': {
    directory: 'react-icons',
    version: '1.4.0',
  },
  '@turystack/react-query-sdk': {
    directory: 'react-query-sdk',
    version: '1.0.1',
  },
  '@turystack/react-testing': {
    directory: 'react-testing',
    version: '2.1.0',
  },
  '@turystack/react-ui': {
    directory: 'react-ui',
    version: '1.3.0',
  },
  '@turystack/saga': {
    directory: 'saga',
    version: '1.1.1',
  },
  // The client of the test audience, a dependency of react-testing.
  '@turystack/testing-client': {
    directory: 'testing-client',
    version: '1.1.0',
  },
  // Only through @turystack/fields: no manifest of a project names it.
  '@turystack/units': {
    directory: 'units',
    version: '1.0.1',
  },
  '@turystack/utils': {
    directory: 'utils',
    version: '1.0.1',
  },
}

/** Where the Turystack packages come from: the registry, or a checkout. */
export type PackageSource = {
  /** The checkout the `file:` links point into; undefined on the registry. */
  localRoot?: string
  registry: boolean
}

/**
 * The published packages, unless a checkout is asked for.
 *
 * A project is born against the registry. Linking a checkout is opt-in —
 * `--local-root <path>` or `TURYSTACK_LOCAL_ROOT` — and one that was asked for
 * but is not a Turystack root is refused rather than ignored.
 *
 * `marker` is a file only that root has. It is a parameter rather than a
 * constant because a backend scaffold and a frontend scaffold prove the root
 * with different packages, and probing for the wrong one silently falls through
 * to "not found".
 */
export async function resolvePackageSource(
  marker: string,
  explicit?: string,
): Promise<PackageSource> {
  const asked = explicit ?? process.env.TURYSTACK_LOCAL_ROOT

  if (!asked) {
    return {
      registry: true,
    }
  }

  const root = resolve(asked)
  const hasMarker = await exists(resolve(root, marker))

  if (!hasMarker) {
    throw new Error(
      `Not a Turystack source root: ${root} has no ${marker}. Drop --local-root and TURYSTACK_LOCAL_ROOT to use the published packages.`,
    )
  }

  return {
    localRoot: root,
    registry: false,
  }
}

function localSpec(target: string, root: string, packageName: string): string {
  const entry = TURYSTACK_PACKAGES[packageName]

  if (!entry) {
    throw new Error(`No local directory mapped for ${packageName}`)
  }

  const path = relative(target, resolve(root, entry.directory))
    .split(sep)
    .join('/')
  const startsRelative = path.startsWith('.')

  return `file:${startsRelative ? path : `./${path}`}`
}

/**
 * The root's `pnpm.overrides` in local mode: every Turystack package, one
 * `file:` spec, relative to the workspace root.
 *
 * Without it a local workspace held two copies of the same library. A `file:`
 * dependency is injected — copied into the virtual store with its peers
 * resolved for the importer — so the copy's identity includes how its peers
 * resolved. `domains/iam` did not declare `@turystack/nestjs-config`, a peer of
 * `nestjs-database`, `nestjs-context` and `nestjs-access`, so pnpm
 * auto-installed the published one; `apps/api` declared the local one. Two
 * peer sets, two copies of each, two `DatabaseModule` classes, and Nest could
 * not resolve `DatabaseRepository` across them at boot. Declaring the peers
 * closes that case (`dependencies.ts`); the override closes the rest — a
 * library that asks for another by a registry range (`backend-config` →
 * `@turystack/config`) gets the local one too, so every `@turystack/*`
 * resolves to exactly one source.
 */
export function turystackOverrides(
  target: string,
  root: string | undefined,
  registry: boolean,
): Record<string, string> {
  if (registry) {
    return {}
  }

  return turystackSpecs(target, root, Object.keys(TURYSTACK_PACKAGES), false)
}

/**
 * Resolves Turystack dependency specifiers for one workspace package.
 *
 * `target` is that package's own directory — a `file:` link is relative to the
 * manifest that declares it, so `apps/api` and `domains/order` reach the same
 * source root through different numbers of `..`.
 */
export function turystackSpecs(
  target: string,
  root: string | undefined,
  packageNames: string[],
  registry: boolean,
): Record<string, string> {
  const entries = [
    ...new Set(packageNames),
  ]
    .sort()
    .map((packageName) => {
      const entry = TURYSTACK_PACKAGES[packageName]

      if (!entry) {
        throw new Error(`No registry version mapped for ${packageName}`)
      }

      if (registry) {
        return [
          packageName,
          `^${entry.version}`,
        ] as const
      }

      if (!root) {
        throw new Error('Turystack source root is required for local links')
      }

      return [
        packageName,
        localSpec(target, root, packageName),
      ] as const
    })

  return Object.fromEntries(entries)
}
