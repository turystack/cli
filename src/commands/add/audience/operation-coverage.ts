import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import { blueprintDirectory } from '../../../workspace/blueprint.js'
import { exists } from '../../../workspace/fs.js'

/** Where a project that keeps a history says what each write operation records. */
export const OPERATION_COVERAGE_PAGE =
  'content/domains/audit/operation-coverage.mdx'

/** The write operations every audience is born with. */
const AUDIENCE_OPERATIONS = [
  'signOut',
  'signUploadUrl',
  'updateProfile',
] as const

function withAudience(row: string, audience: string): string {
  const [start, operation, audiences, ...rest] = row.split('|')
  const isOfAudience = AUDIENCE_OPERATIONS.some(
    (name) => operation?.trim() === `\`${name}\``,
  )
  const isListed = audiences?.includes(`\`${audience}\``)

  if (!isOfAudience || isListed) {
    return row
  }

  return [
    start,
    operation,
    ` ${audiences?.trim()} · \`${audience}\` `,
    ...rest,
  ].join('|')
}

/**
 * Names a new audience in the rows of the operations it is born with: a write
 * operation the page does not cover fails `turystack-proof structure`. A
 * project without a history has no page, and nothing to write.
 */
export async function coverAudienceOperations(
  root: string,
  audience: string,
): Promise<void> {
  const page = resolve(
    root,
    await blueprintDirectory(root),
    OPERATION_COVERAGE_PAGE,
  )

  if (!(await exists(page))) {
    return
  }

  const source = await readFile(page, 'utf8')

  await writeFile(
    page,
    source
      .split('\n')
      .map((line) =>
        line.startsWith('|') ? withAudience(line, audience) : line,
      )
      .join('\n'),
    'utf8',
  )
}
