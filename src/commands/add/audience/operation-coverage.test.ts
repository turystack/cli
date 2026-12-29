import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { blueprintDirectory } from '../../../workspace/blueprint.js'
import { exists, writeFiles } from '../../../workspace/fs.js'
import {
  coverAudienceOperations,
  OPERATION_COVERAGE_PAGE,
} from './operation-coverage.js'

const PAGE = `| Operação | Audiences | Auditoria | Evento |
|---|---|---|---|
| \`signOut\` | \`console\` · \`backoffice\` | \`session_revoked\` | \`iam.session_revoked\` |
| \`updateProfile\` | \`console\` · \`backoffice\` | \`user_updated\` | \`iam.user_updated\` |
| \`createRole\` | \`console\` · \`backoffice\` | \`role_created\` | \`iam.role_created\` |

| Operação | Audiences | Motivo | Evento |
|---|---|---|---|
| \`signUploadUrl\` | \`console\` · \`backoffice\` | Só assina o envio. | — |
`

const roots: string[] = []

async function project(files: Record<string, string> = {}) {
  const root = await mkdtemp(join(tmpdir(), 'turystack-coverage-'))

  roots.push(root)
  await writeFiles(root, {
    'package.json': '{}\n',
    ...files,
  })

  const page = resolve(
    root,
    await blueprintDirectory(root),
    OPERATION_COVERAGE_PAGE,
  )

  return {
    page,
    root,
  }
}

afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((root) =>
      rm(root, {
        force: true,
        recursive: true,
      }),
    ),
  )
})

describe('coverAudienceOperations', () => {
  it('names the audience in the operations it is born with, once', async () => {
    const { page, root } = await project()

    await writeFiles(root, {
      [page.slice(root.length + 1)]: PAGE,
    })
    await coverAudienceOperations(root, 'partner')
    await coverAudienceOperations(root, 'partner')

    expect(await readFile(page, 'utf8')).toBe(
      PAGE.replace(
        '| `signOut` | `console` · `backoffice` |',
        '| `signOut` | `console` · `backoffice` · `partner` |',
      )
        .replace(
          '| `updateProfile` | `console` · `backoffice` |',
          '| `updateProfile` | `console` · `backoffice` · `partner` |',
        )
        .replace(
          '| `signUploadUrl` | `console` · `backoffice` |',
          '| `signUploadUrl` | `console` · `backoffice` · `partner` |',
        ),
    )
  })

  it('writes nothing in a project with no history', async () => {
    const { page, root } = await project()

    await coverAudienceOperations(root, 'partner')

    expect(await exists(page)).toBe(false)
  })
})
