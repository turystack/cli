import { readFile, writeFile } from 'node:fs/promises'

import { exists } from './fs.js'

/**
 * Whether `source` already holds `line` — every line of it, trimmed, as whole
 * consecutive lines.
 *
 * Whole lines, never a substring: `suborders,` contains `orders,` and
 * `config.get('WORKSHOP_ORIGIN')` contains `SHOP_ORIGIN`, and reading either
 * as "already registered" skipped the insertion while the command reported
 * success. Trimmed, because the formatter may re-indent what the CLI wrote.
 */
export function containsLines(source: string, line: string): boolean {
  const wanted = line.split('\n').map((entry) => entry.trim())
  const lines = source.split('\n').map((entry) => entry.trim())

  for (let start = 0; start + wanted.length <= lines.length; start += 1) {
    const matchesHere = wanted.every(
      (entry, offset) => lines[start + offset] === entry,
    )

    if (matchesHere) {
      return true
    }
  }

  return false
}

/**
 * Inserts a line above a marker the template left behind.
 *
 * Regenerating these files would be simpler and wrong: `app.module.ts` is where
 * a project registers its own providers, and a locale's barrel is where it
 * registers namespaces of its own — rewriting either to add one entry would
 * throw that away. The markers are the seam that lets the CLI keep editing a
 * file the project also owns. Inserting a line that is already there is a
 * no-op, so running a command twice registers once.
 */
export async function insertBefore(
  path: string,
  marker: string,
  line: string,
  what = 'the entry',
): Promise<void> {
  const source = await readFile(path, 'utf8')

  const alreadyInserted = containsLines(source, line)

  if (alreadyInserted) {
    return
  }

  const hasMarker = source.includes(marker)

  if (!hasMarker) {
    throw new Error(
      `Could not find "${marker.trim()}" in ${path}. Add ${what} by hand, or restore the marker comment.`,
    )
  }

  await writeFile(path, source.replace(marker, `${line}\n${marker}`), 'utf8')
}

export type MarkerCheck = {
  marker: string
  path: string
}

/**
 * The markers a command is about to write above that are not there — each as
 * `<path>: <marker>`, or `<path>: file not found`.
 *
 * A command that edits several files checks them all before writing any: a
 * marker missing from the fifth file used to fail after the first four were
 * written and the package folder created, and the next run then stopped at
 * "Target directory is not empty". Checking first is what keeps a failure
 * from leaving anything behind.
 */
export async function findMissingMarkers(
  checks: readonly MarkerCheck[],
): Promise<string[]> {
  const missing: string[] = []
  const sources = new Map<string, string | undefined>()

  for (const check of checks) {
    const alreadyRead = sources.has(check.path)

    if (!alreadyRead) {
      const fileExists = await exists(check.path)
      let contents: string | undefined

      if (fileExists) {
        contents = await readFile(check.path, 'utf8')
      }

      sources.set(check.path, contents)
    }

    const source = sources.get(check.path)

    if (source === undefined) {
      const entry = `${check.path}: file not found`

      const alreadyMissing = missing.includes(entry)

      if (!alreadyMissing) {
        missing.push(entry)
      }

      continue
    }

    const hasMarker = source.includes(check.marker)

    if (!hasMarker) {
      missing.push(`${check.path}: ${check.marker.trim()}`)
    }
  }

  return missing
}
