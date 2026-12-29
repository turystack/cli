import { resolve } from 'node:path'

import { exists, readJson } from './fs.js'

/** Where the blueprint lives when the root `package.json` does not say. */
export const DEFAULT_BLUEPRINT = 'blueprint'

/** Where a repository created before it moved to the root keeps it. */
export const LEGACY_BLUEPRINT = 'apps/blueprint'

type RootManifest = {
  turystack?: {
    blueprint?: unknown
  }
}

/**
 * The blueprint's folder in a repository, repository-relative, by the rule the
 * gates, the infra and the pipeline read it with: the root `package.json`'s
 * `turystack.blueprint`; without it `blueprint/`, or `apps/blueprint` in a
 * repository that still has it there.
 */
export async function blueprintDirectory(root: string): Promise<string> {
  const manifestPath = resolve(root, 'package.json')
  const manifestExists = await exists(manifestPath)
  const configured = manifestExists
    ? (await readJson<RootManifest>(manifestPath)).turystack?.blueprint
    : undefined

  if (typeof configured === 'string' && configured !== '') {
    return configured.replace(/^\.\//, '').replace(/\/+$/, '')
  }

  const atRoot = await exists(resolve(root, DEFAULT_BLUEPRINT))

  if (atRoot) {
    return DEFAULT_BLUEPRINT
  }

  const legacy = await exists(resolve(root, LEGACY_BLUEPRINT))

  return legacy ? LEGACY_BLUEPRINT : DEFAULT_BLUEPRINT
}
