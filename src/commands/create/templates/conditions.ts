import type { GeneratedFiles } from '../../../workspace/fs.js'
import { FEATURES, type Feature, type Features } from '../questions/features.js'

// turystack-proof:pattern-data — this file reads the marks of the templates.

/**
 * The marks a template file carries, each alone on its line, in the comment
 * syntax of its language (`//`, `#`, `--`, JSX and CSS blocks):
 *
 *   // turystack:file-if company        first line: the whole file
 *   // turystack:if phone && !email
 *   // turystack:else
 *   // turystack:end
 *
 * Blocks nest. None of the marks reaches the repository.
 */
const MARK =
  /^\s*(?:\/\/|#|--|\{?\/\*|<!--)\s*turystack:(file-if|if|else|end)(?:\s+(.*?))?\s*(?:\*\/\}?|-->)?\s*$/u

function holdsTerm(term: string, features: Features, path: string): boolean {
  const negated = term.startsWith('!')
  const name = (negated ? term.slice(1) : term) as Feature

  if (!FEATURES.includes(name)) {
    throw new Error(`${path}: "${name}" is not a feature a template can ask.`)
  }

  return features.has(name) !== negated
}

/** `a && !b || c`: `&&` binds first, and there are no parentheses. */
export function holds(
  condition: string,
  features: Features,
  path: string,
): boolean {
  // Every term is read, so a misspelled one fails whatever the answers are.
  const groups = condition
    .split('||')
    .map((group) =>
      group.split('&&').map((term) => holdsTerm(term.trim(), features, path)),
    )

  return groups.some((terms) => terms.every(Boolean))
}

type Block = {
  condition: boolean
  /** What surrounds it is written. */
  outer: boolean
  inElse: boolean
}

function isOpen(block: Block | undefined): boolean {
  if (!block) {
    return true
  }

  return block.outer && block.condition !== block.inElse
}

/** The file as this project gets it, or `undefined` when it does not get it. */
export function resolveConditions(
  source: string,
  features: Features,
  path: string,
): string | undefined {
  if (!source.includes('turystack:')) {
    return source
  }

  const blocks: Block[] = []
  const lines: string[] = []

  for (const [index, line] of source.split('\n').entries()) {
    const [, mark, condition = ''] = MARK.exec(line) ?? []
    const current = blocks.at(-1)

    if (mark === undefined) {
      if (isOpen(current)) {
        lines.push(line)
      }

      continue
    }

    const at = `${path}:${index + 1}`

    if (mark === 'file-if') {
      if (index > 0) {
        throw new Error(`${at}: turystack:file-if goes on the first line.`)
      }

      if (!holds(condition, features, at)) {
        return undefined
      }

      continue
    }

    if (mark === 'if') {
      blocks.push({
        condition: holds(condition, features, at),
        inElse: false,
        outer: isOpen(current),
      })

      continue
    }

    if (!current) {
      throw new Error(`${at}: turystack:${mark} without a turystack:if.`)
    }

    if (mark === 'end') {
      blocks.pop()

      continue
    }

    if (current.inElse) {
      throw new Error(`${at}: a second turystack:else in the same block.`)
    }

    current.inElse = true
  }

  if (blocks.length > 0) {
    throw new Error(`${path}: a turystack:if is never closed.`)
  }

  return lines.join('\n')
}

/** A whole tree as this project gets it. */
export function resolveTree(
  files: GeneratedFiles,
  features: Features,
): GeneratedFiles {
  return Object.fromEntries(
    Object.entries(files).flatMap(([path, source]) => {
      const resolved = resolveConditions(source, features, path)

      return resolved === undefined
        ? []
        : [
            [
              path,
              resolved,
            ],
          ]
    }),
  )
}
