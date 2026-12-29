import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import { appShortcutScripts } from '../../create/templates/workspace.js'

/**
 * Writes a new app's shortcuts into the root `package.json` —
 * `<app>:dev`, `<app>:e2e`, `<app>:e2e:ui`, each `pnpm --filter ./apps/<app>
 * run <script>` — beside the ones `create` wrote, so the app runs from the
 * root like every other. The root's suites (`test:e2e`, `test:smoke`,
 * `test:e2e:full`) need nothing: they run every app that has the script.
 *
 * A JSON file holds no marker comment, so the scripts object is the anchor:
 * its absence is refused before anything is written (`rootScriptsMissing`),
 * and a shortcut already there is kept as it is.
 */
export async function writeAppShortcuts(
  root: string,
  app: string,
): Promise<string[]> {
  const path = resolve(root, 'package.json')
  const manifest = JSON.parse(await readFile(path, 'utf8')) as {
    scripts?: Record<string, string>
  }
  const scripts = manifest.scripts ?? {}
  const added = Object.entries(appShortcutScripts(app)).filter(
    ([name]) => scripts[name] === undefined,
  )

  if (added.length === 0) {
    return []
  }

  manifest.scripts = {
    ...scripts,
    ...Object.fromEntries(added),
  }
  await writeFile(path, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')

  return added.map(([name]) => name)
}

/** Why the root cannot take the shortcuts, or `undefined` when it can. */
export async function rootScriptsMissing(
  root: string,
): Promise<string | undefined> {
  const path = resolve(root, 'package.json')

  try {
    const manifest = JSON.parse(await readFile(path, 'utf8')) as {
      scripts?: unknown
    }
    const hasScripts =
      typeof manifest.scripts === 'object' && manifest.scripts !== null

    return hasScripts ? undefined : `${path}: "scripts"`
  } catch {
    return `${path}: file not found or not JSON`
  }
}
