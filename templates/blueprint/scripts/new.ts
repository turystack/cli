/**
 * pnpm docs:new-domain <domain> <PREFIXO> ["Nome"]
 * pnpm docs:new-entity <domain> <entity>
 * pnpm docs:new-flow   <domain> <flow-slug> "<Título>"
 *
 * Copia o esqueleto de `templates/` para `content/`, troca os tokens
 * (`__DOMAIN__`, `__DOMAIN_TITLE__`, `__PREFIX__`, `__ENTITY__`,
 * `__ENTITY_TITLE__`, `__FLOW__`) e registra a página no `_meta.ts`, acima da
 * linha marcadora. Sidebar e títulos usam o nome de exibição: o domain com a
 * primeira letra maiúscula (`billing` → Billing; uma sigla vem no terceiro
 * argumento: IAM) e a entity idem (`role_permission` → Role permission):
 * - domain → `content/domains/<domain>/` (Overview);
 * - entity → a página da entity em Domains e a da tabela em Data Modelling; a
 *   primeira entity do domain cria o separador `Entities` e o grupo do domain
 *   em Data Modelling — um grupo sem página quebra o build do Nextra;
 * - flow → `content/domains/<domain>/<flow-slug>.mdx`; o primeiro flow do
 *   domain cria também o separador `Flows`.
 * Confere tudo antes de escrever: nada existe ainda e todo marcador está no
 * lugar; senão sai com 1 sem tocar em nenhum arquivo. As páginas nascem com
 * `turystack:unfilled`.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const SLUG = /^[a-z][a-z0-9-]*$/
const ENTITY = /^[a-z][a-z0-9_]*$/

const [kind, domain, name, flowTitle] = process.argv.slice(2)

function firstUpper(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

/** `data-transfer` → Data Transfer. */
function domainTitle(slug: string): string {
  return slug.split('-').map(firstUpper).join(' ')
}

/** O nome de exibição que o domain já tem no sidebar de Domains. */
function displayOf(slug: string): string {
  const meta = readFileSync(join(ROOT, 'content/domains/_meta.ts'), 'utf8')
  for (const line of meta.split('\n')) {
    const match = line.trim().match(/^'?([a-z][a-z0-9-]*)'?: '([^']+)',$/)
    if (match?.[1] === slug && match[2]) {
      return match[2]
    }
  }
  return domainTitle(slug)
}

/** `role_permission` → Role permission. */
function entityTitle(entity: string): string {
  return firstUpper(entity.replaceAll('_', ' '))
}

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

function key(value: string): string {
  const isIdentifier = /^[a-z_][a-z0-9_]*$/.test(value)
  return isIdentifier ? value : `'${value}'`
}

function quote(value: string): string {
  return `'${value.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`
}

type Write = {
  file: string
  content: string
}

const writes: Write[] = []
const pending = new Map<string, string>()

function current(file: string): string {
  return pending.get(file) ?? readFileSync(file, 'utf8')
}

/** Planeja `<key>: <title>,` (e linhas extras) acima da linha com o marcador. */
function register(
  file: string,
  marker: string,
  entry: string,
  title: string,
  before: string[] = [],
): void {
  const planned = pending.has(file)
  const exists = planned ? true : existsSync(file)
  if (!exists) {
    fail(`${file} não existe; nada foi escrito`)
  }
  const source = current(file)
  const line = source.split('\n').find((l) => l.includes(`// ${marker}`))
  if (!line) {
    fail(`${file}: falta a linha "// ${marker}"; nada foi escrito`)
  }
  const indent = line.slice(0, line.indexOf('//'))
  const added = [
    ...before,
    `${key(entry)}: ${quote(title)},`,
  ]
    .map((l) => `${indent}${l}`)
    .join('\n')
  // Função no replace: `$&` num título não vira padrão de substituição.
  pending.set(
    file,
    source.replace(line, () => `${added}\n${line}`),
  )
}

function copy(
  template: string,
  target: string,
  tokens: Record<string, string>,
): void {
  const targetExists = existsSync(target)
  if (targetExists) {
    fail(`${target} já existe; nada foi escrito`)
  }
  let source = readFileSync(join(ROOT, 'templates', template), 'utf8')
  for (const [token, value] of Object.entries(tokens)) {
    source = source.replaceAll(token, () => value)
  }
  writes.push({
    content: source,
    file: target,
  })
}

const domains = join(ROOT, 'content/domains')
const modelling = join(ROOT, 'content/data-modelling')

if (!domain) {
  fail('domain: kebab-case minúsculo (iam, data-transfer)')
}
const validDomain = SLUG.test(domain)
if (!validDomain) {
  fail('domain: kebab-case minúsculo (iam, data-transfer)')
}

let done: string

if (kind === 'domain') {
  const prefix = name
  if (!prefix) {
    fail('uso: pnpm docs:new-domain <domain> <PREFIXO-MAIÚSCULO> ["Nome"]')
  }
  const validPrefix = /^[A-Z][A-Z0-9]*$/.test(prefix)
  if (!validPrefix) {
    fail('uso: pnpm docs:new-domain <domain> <PREFIXO-MAIÚSCULO> ["Nome"]')
  }
  const display = flowTitle ?? domainTitle(domain)
  const tokens = {
    __DOMAIN__: domain,
    __DOMAIN_TITLE__: display,
    __PREFIX__: prefix,
  }
  for (const dir of [
    join(domains, domain),
    join(modelling, domain),
  ]) {
    const directoryExists = existsSync(dir)
    if (directoryExists) {
      fail(`${dir} já existe; nada foi escrito`)
    }
  }
  copy('domain/_meta.ts', join(domains, domain, '_meta.ts'), tokens)
  copy('domain/index.mdx', join(domains, domain, 'index.mdx'), tokens)
  register(join(domains, '_meta.ts'), 'turystack:domains', domain, display)
  done = `✓ domain ${domain} (${prefix}) criado em Domains; Data Modelling ganha o grupo com a primeira entity`
} else if (kind === 'entity' || kind === 'flow') {
  const index = join(domains, domain, 'index.mdx')
  const domainExists = existsSync(index)
  if (!domainExists) {
    fail(`domain "${domain}" não existe; rode pnpm docs:new-domain antes`)
  }
  const prefix = readFileSync(index, 'utf8').match(
    /\*\*Prefixo:\*\* `([A-Z][A-Z0-9]*)`/,
  )?.[1]
  if (!prefix) {
    fail(`${index}: falta a linha "**Prefixo:** \`PREFIXO\`."`)
  }
  if (kind === 'entity') {
    if (!name) {
      fail('uso: pnpm docs:new-entity <domain> <entity_snake_case>')
    }
    const validEntity = ENTITY.test(name)
    if (!validEntity) {
      fail('uso: pnpm docs:new-entity <domain> <entity_snake_case>')
    }
    const tokens = {
      __DOMAIN__: domain,
      __ENTITY__: name,
      __ENTITY_TITLE__: entityTitle(name),
      __PREFIX__: prefix,
    }
    copy('domain/entity.mdx', join(domains, domain, `${name}.mdx`), tokens)
    copy(
      'data-modelling/table.mdx',
      join(modelling, domain, `${name}.mdx`),
      tokens,
    )
    const meta = join(domains, domain, '_meta.ts')
    const entityTitleText = entityTitle(name)
    const hasEntitiesSeparator = current(meta).includes("'--entities'")
    register(
      meta,
      'turystack:entities',
      name,
      entityTitleText,
      hasEntitiesSeparator
        ? []
        : [
            "'--entities': {",
            "  title: 'Entities',",
            "  type: 'separator',",
            '},',
          ],
    )
    const group = join(modelling, domain, '_meta.ts')
    const groupExists = existsSync(group)
    if (!groupExists) {
      copy('data-modelling/_meta.ts', group, tokens)
      pending.set(group, writes.pop()?.content ?? '')
      register(
        join(modelling, '_meta.ts'),
        'turystack:domains',
        domain,
        displayOf(domain),
      )
    }
    register(group, 'turystack:entities', name, entityTitle(name))
    done = `✓ entity ${domain}/${name} criada em Domains e Data Modelling`
  } else {
    if (!name) {
      fail('uso: pnpm docs:new-flow <domain> <flow-slug> "<Título em PT-BR>"')
    }
    const validFlowSlug = SLUG.test(name)
    if (!validFlowSlug || !flowTitle) {
      fail('uso: pnpm docs:new-flow <domain> <flow-slug> "<Título em PT-BR>"')
    }
    copy('domain/flow.mdx', join(domains, domain, `${name}.mdx`), {
      __DOMAIN__: domain,
      // Vai no frontmatter: entre aspas, um título com `:` continua YAML válido.
      __FLOW__: JSON.stringify(flowTitle),
      __PREFIX__: prefix,
    })
    const meta = join(domains, domain, '_meta.ts')
    let hasFlowsSeparator = false
    const metaExists = existsSync(meta)
    if (metaExists) {
      hasFlowsSeparator = current(meta).includes("'--flows'")
    }
    const separator = hasFlowsSeparator
      ? []
      : [
          "'--flows': {",
          "  title: 'Flows',",
          "  type: 'separator',",
          '},',
        ]
    register(meta, 'turystack:flows', name, flowTitle, separator)
    done = `✓ flow ${domain}/${name} criado; acrescente-o à tabela Flows do Overview de ${domain}`
  }
} else {
  fail('uso: node scripts/new.ts domain|entity|flow …')
}

// Só escreve depois de tudo conferido.
for (const { file, content } of writes) {
  mkdirSync(dirname(file), {
    recursive: true,
  })
  writeFileSync(file, content)
}
for (const [file, content] of pending) {
  mkdirSync(dirname(file), {
    recursive: true,
  })
  writeFileSync(file, content)
}
process.stdout.write(`${done}\n`)
