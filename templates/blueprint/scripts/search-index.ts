import { readdirSync, readFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { close, createIndex } from 'pagefind'

import { PROJECT_NAME } from '../src/lib/project'
import { isReferencePage } from '../src/lib/reference-pages'

const ROOT = resolve(import.meta.dirname, '..')
const CONTENT = join(ROOT, 'content')
const OUTPUT = join(ROOT, 'public/_pagefind')

function succeed<
  Response extends {
    errors: string[]
  },
>(response: Response): Response {
  if (response.errors.length > 0) {
    throw new Error(response.errors.join('\n'))
  }
  return response
}

function frontMatter(source: string, field: string): string {
  const value = source.match(new RegExp(`^${field}: (".*")$`, 'm'))?.[1]
  if (value === undefined) {
    throw new Error(`falta "${field}" no frontmatter`)
  }
  return (JSON.parse(value) as string)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
}

const { index } = succeed(await createIndex())
if (!index) {
  throw new Error('o Pagefind não abriu o índice')
}

const built = succeed(
  await index.addDirectory({
    path: join(ROOT, '.next/server/app'),
  }),
)

// As páginas de referência não têm HTML no build: entram pelo que mostram na busca.
const reference = readdirSync(CONTENT, {
  encoding: 'utf8',
  recursive: true,
})
  .filter((file) => file.endsWith('.mdx'))
  .map((file) => file.replace(/\.mdx$/, ''))
  .filter(isReferencePage)

for (const route of reference) {
  const source = readFileSync(join(CONTENT, `${route}.mdx`), 'utf8')
  const title = frontMatter(source, 'title')
  const description = frontMatter(source, 'description')
  succeed(
    await index.addHTMLFile({
      content: `<html lang="pt-BR"><head><title>${title} · ${PROJECT_NAME} Blueprint</title></head><body><main data-pagefind-body><p>${title} — ${description}</p></main></body></html>`,
      url: `/${route}.html`,
    }),
  )
}

rmSync(OUTPUT, {
  force: true,
  recursive: true,
})
succeed(
  await index.writeFiles({
    outputPath: OUTPUT,
  }),
)
await close()

process.stdout.write(
  `✓ busca: ${built.page_count} arquivos do build e ${reference.length} páginas de referência\n`,
)
