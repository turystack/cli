/**
 * pnpm docs:check-unfilled [arquivo…]
 *
 * Página vazia é uma decisão que ninguém tomou. Falha (exit 1) quando uma
 * página do docs:
 * - ainda tem o marker `turystack:unfilled`;
 * - ainda tem placeholder do esqueleto (`preencher` em qualquer forma ou um
 *   token `__DOMAIN__`…);
 * - tem o corpo vazio (só frontmatter, comentários e títulos);
 * - não tem `title` e `description` no frontmatter, ou tem H1 no corpo (o
 *   título vem do frontmatter).
 * Sem argumentos, varre `content/**\/*.mdx` e `src/lib/project.ts`.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const MARKER = 'turystack:unfilled'
const PLACEHOLDER =
  /preencher|__(?:DOMAIN|DOMAIN_TITLE|PREFIX|ENTITY|ENTITY_TITLE|FLOW)__/

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const file = join(dir, name)
    const isDirectory = statSync(file).isDirectory()
    if (isDirectory) {
      return walk(file)
    }
    const isPage = name.endsWith('.mdx')
    return isPage
      ? [
          file,
        ]
      : []
  })
}

function problems(file: string): string[] {
  // CRLF vira LF: o frontmatter é lido com `\n`.
  const source = readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
  const found: string[] = []
  const marked = source.includes(MARKER)
  if (marked) {
    found.push(`marker ${MARKER}`)
  }
  const placeholder = source.match(PLACEHOLDER)
  if (placeholder) {
    found.push(`placeholder do esqueleto ("${placeholder[0]}")`)
  }
  const isPage = file.endsWith('.mdx')
  if (!isPage) {
    return found
  }

  const frontmatter = source.match(/^---\n([\s\S]*?)\n---\n?/)
  const head = frontmatter?.[1] ?? ''
  // `title: ""` e `title: ''` contam como vazios.
  for (const field of [
    'title',
    'description',
  ]) {
    const value = head
      .match(new RegExp(`^${field}:(.*)$`, 'm'))?.[1]
      .trim()
      .replace(/^(["'])(.*)\1$/, '$2')
      .trim()
    if (!value) {
      found.push(`frontmatter sem ${field}`)
    }
  }
  // O frontmatter não é Markdown: crase aparece literal no título e na busca,
  // e `chave: a: b` sem aspas é um mapa aninhado que derruba o build.
  for (const line of head.split('\n')) {
    const backtickInTitle = /^(?:title|description):.*`/.test(line)
    if (backtickInTitle) {
      found.push(`crase no frontmatter: ${line}`)
    }
    const unquotedColon = /^\w+: [^"'].*: /.test(line)
    if (unquotedColon) {
      found.push(`valor com ": " sem aspas no frontmatter: ${line}`)
    }
  }

  const body = source.slice(frontmatter?.[0].length ?? 0)
  // Linhas `#` dentro de bloco de código (comentário de shell) não são H1.
  const prose = body.replace(/^```[\s\S]*?^```/gm, '')
  const hasHeadingOne = /^#\s/m.test(prose)
  if (hasHeadingOne) {
    found.push('H1 no corpo (o título vem do frontmatter)')
  }
  const content = body
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/^import .*$/gm, '')
    .replace(/^#{1,6}\s.*$/gm, '')
    .trim()
  if (content.length === 0) {
    found.push('corpo vazio')
  }
  return found
}

const args = process.argv.slice(2)
const files =
  args.length > 0
    ? args.map((arg) => resolve(process.cwd(), arg))
    : [
        ...walk(join(ROOT, 'content')),
        join(ROOT, 'src/lib/project.ts'),
      ]

let failed = 0
for (const file of files) {
  const found = problems(file)
  if (found.length > 0) {
    failed += 1
    console.error(`✗ ${relative(ROOT, file)}: ${found.join('; ')}`)
  }
}

if (failed > 0) {
  console.error(`\n${failed} de ${files.length} arquivo(s) não preenchido(s).`)
  process.exit(1)
}
process.stdout.write(`✓ ${files.length} arquivo(s) preenchido(s).\n`)
