/**
 * pnpm docs:sync [--from <dir-com-openapi>]
 *
 * Valida as specs que o código gera e refaz a API Reference e a aba Events:
 * - public/openapi/<audience>.json — OpenAPI 3.x de cada audience (apps/api).
 * - public/asyncapi/events.json — AsyncAPI 3 dos eventos, escrito por
 *   packages/events a partir dos contratos.
 * Com `--from`, a pasta vira a lista completa de audiences: copia os
 * `<audience>.json` dela e apaga de public/openapi/ os que ela não tem.
 * `pnpm api:generate`, na raiz, roda `docs:sync --from ../apps/api/openapi`
 * depois de escrever as specs: ninguém copia uma spec à mão.
 *
 * Junta as audiences em public/api-reference.json, que o Scalar mostra com um
 * sidebar só, Audience → API:
 * - cada tag vira `<audience>/<tag>` e `x-tagGroups` agrupa por audience;
 * - o caminho do server (`/api/v1/console`) entra na rota;
 * - um componente com o mesmo nome e conteúdo diferente (comparado com tudo
 *   o que ele referencia) ganha o prefixo da audience, e só os `$ref` e os
 *   `security` daquela audience passam a apontar para ele.
 * - cada operationId vira `<audience>.<operationId>`: o mesmo nome vive em
 *   mais de uma audience (`listOrganizations`), cada uma o seu documento.
 * Sai com 1 em spec inválida, rota repetida (comparada como template),
 * operationId repetido na mesma audience ou prefixo que colide com um nome
 * que já existe.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { slug } from '../src/lib/slug.ts'

const ROOT = resolve(import.meta.dirname, '..')
const OPENAPI_DIR = join(ROOT, 'public/openapi')
const ASYNCAPI_FILE = join(ROOT, 'public/asyncapi/events.json')
const WORKERS_DIR = resolve(ROOT, '../apps/workers/src')
const PAGES_DIR = join(ROOT, 'content/api-reference')
const REFERENCE_FILE = join(ROOT, 'public/api-reference.json')
const GENERATED = '{/* gerado por docs:sync — não editar */}'
const AUDIENCE = /^[a-z][a-z0-9-]*$/

const errors: string[] = []

function readJson(file: string): Record<string, unknown> | null {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>
  } catch (error) {
    errors.push(`${file}: JSON inválido (${String(error)})`)
    return null
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  const isArray = Array.isArray(value)
  return !isArray
}

function validateOpenApi(file: string): boolean {
  const doc = readJson(file)
  if (!doc) {
    return false
  }
  const before = errors.length
  let supportedOpenApi = false
  if (typeof doc.openapi === 'string') {
    supportedOpenApi = /^3\.[01]\./.test(doc.openapi)
  }
  if (!supportedOpenApi) {
    errors.push(`${file}: "openapi" precisa ser 3.0.x ou 3.1.x`)
  }
  const info = doc.info
  const infoIsObject = isObject(info)
  if (!infoIsObject || typeof info.title !== 'string') {
    errors.push(`${file}: falta info.title`)
  }
  const paths = doc.paths
  let hasPaths = false
  const pathsIsObject = isObject(paths)
  if (pathsIsObject) {
    hasPaths = Object.keys(paths).length > 0
  }
  if (!hasPaths) {
    errors.push(`${file}: "paths" vazio`)
  }
  const components = doc.components
  const componentsIsObject = isObject(components)
  const schemas = componentsIsObject ? components.schemas : undefined
  let hasException = false
  const schemasIsObject = isObject(schemas)
  if (schemasIsObject) {
    hasException = isObject(schemas.Exception)
  }
  if (!hasException) {
    errors.push(
      `${file}: falta components.schemas.Exception (o nestjs-server sempre registra)`,
    )
  }
  return errors.length === before
}

// Uma audience declarada antes das rotas publica um documento sem operação:
// não há API dela para mostrar ainda, e o sync a pula.
function declaresNoRouteYet(file: string): boolean {
  const doc = readJson(file)
  if (!doc || !isObject(doc.paths)) {
    return false
  }
  return Object.keys(doc.paths).length === 0
}

function validateAsyncApi(file: string): void {
  const doc = readJson(file)
  if (!doc) {
    return
  }
  let supportedAsyncApi = false
  if (typeof doc.asyncapi === 'string') {
    supportedAsyncApi = doc.asyncapi.startsWith('3.')
  }
  if (!supportedAsyncApi) {
    errors.push(`${file}: "asyncapi" precisa ser 3.x`)
  }
  const channels = doc.channels
  let hasChannels = false
  const channelsIsObject = isObject(channels)
  if (channelsIsObject) {
    hasChannels = Object.keys(channels).length > 0
  }
  if (!hasChannels) {
    errors.push(`${file}: "channels" vazio`)
  }
  const operationsIsObject = isObject(doc.operations)
  if (!operationsIsObject) {
    errors.push(`${file}: falta "operations"`)
  }
}

function title(audience: string): string {
  return audience
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

const fromIndex = process.argv.indexOf('--from')
if (fromIndex !== -1) {
  const from = process.argv[fromIndex + 1]
  if (!from) {
    console.error('--from precisa de uma pasta')
    process.exit(1)
  }
  // Valida na origem antes de copiar: spec ruim nunca entra em public/.
  const specs = readdirSync(from).filter((n) => n.endsWith('.json'))
  if (specs.length === 0) {
    errors.push(`${from}: nenhuma spec de audience`)
  }
  const incoming: string[] = []
  for (const name of specs) {
    const validAudience = AUDIENCE.test(basename(name, '.json'))
    if (!validAudience) {
      errors.push(`${join(from, name)}: nome de audience inválido`)
      continue
    }
    const noRouteYet = declaresNoRouteYet(join(from, name))
    if (noRouteYet) {
      process.stdout.write(
        `- ${name} ignorado: a audience ainda não tem rota\n`,
      )
      continue
    }
    incoming.push(name)
    validateOpenApi(join(from, name))
  }
  if (errors.length > 0) {
    for (const error of errors) {
      console.error(`✗ ${error}`)
    }
    console.error('nada foi copiado')
    process.exit(1)
  }
  mkdirSync(OPENAPI_DIR, {
    recursive: true,
  })
  for (const name of readdirSync(OPENAPI_DIR)) {
    const isSpec = name.endsWith('.json')
    if (!isSpec) {
      continue
    }
    const stillIncoming = incoming.includes(name)
    if (!stillIncoming) {
      rmSync(join(OPENAPI_DIR, name))
      process.stdout.write(
        `- public/openapi/${name} removido (não veio em ${from})\n`,
      )
    }
  }
  for (const name of incoming) {
    copyFileSync(join(from, name), join(OPENAPI_DIR, name))
  }
}

const openApiDirectoryExists = existsSync(OPENAPI_DIR)
const audiences = openApiDirectoryExists
  ? readdirSync(OPENAPI_DIR)
      .filter((name) => name.endsWith('.json'))
      .map((name) => basename(name, '.json'))
      .sort()
  : []

for (const audience of audiences) {
  const validAudience = AUDIENCE.test(audience)
  if (!validAudience) {
    errors.push(`public/openapi/${audience}.json: nome de audience inválido`)
    continue
  }
  validateOpenApi(join(OPENAPI_DIR, `${audience}.json`))
}

const hasAsyncApi = existsSync(ASYNCAPI_FILE)
if (hasAsyncApi) {
  validateAsyncApi(ASYNCAPI_FILE)
}

if (audiences.length === 0) {
  errors.push('public/openapi: nenhuma spec de audience')
}

function fail(): never {
  for (const error of errors) {
    console.error(`✗ ${error}`)
  }
  process.exit(1)
}

if (errors.length > 0) {
  fail()
}

const METHODS = [
  'delete',
  'get',
  'head',
  'options',
  'patch',
  'post',
  'put',
  'trace',
]

type Json = Record<string, unknown>

function firstParagraph(text: unknown): string {
  return typeof text === 'string'
    ? text
        .split(/\n\s*\n/)[0]
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/\.$/, '')
    : ''
}

function pascal(audience: string): string {
  return title(audience).replaceAll(' ', '')
}

const REF = /^#\/components\/([^/]+)\/(.+)$/

/** JSON com as chaves em ordem: dois objetos iguais dão a mesma string. */
function stable(value: unknown): string {
  const isArray = Array.isArray(value)
  if (isArray) {
    return `[${value.map(stable).join(',')}]`
  }
  const valueIsObject = isObject(value)
  if (valueIsObject) {
    return `{${Object.keys(value)
      .filter((key) => value[key] !== undefined)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stable(value[key])}`)
      .join(',')}}`
  }
  return JSON.stringify(value)
}

type Spec = {
  audience: string
  doc: Json
  sections: Record<string, Json>
}

const specs: Spec[] = audiences.map((audience) => {
  const doc = readJson(join(OPENAPI_DIR, `${audience}.json`)) as Json
  const declaredComponents = doc.components
  const componentsIsObject = isObject(declaredComponents)
  const components = componentsIsObject ? declaredComponents : {}
  const sections: Record<string, Json> = {}
  for (const [section, entries] of Object.entries(components)) {
    const entriesIsObject = isObject(entries)
    if (entriesIsObject) {
      sections[section] = entries
    }
  }
  return {
    audience,
    doc,
    sections,
  }
})

/**
 * O conteúdo de um componente com tudo o que ele referencia já resolvido:
 * dois `InvitationPage` iguais no texto mas com `Invitation` diferentes
 * ficam diferentes aqui.
 */
function signature(spec: Spec, section: string, name: string): string {
  const seen = new Set<string>()
  function expand(value: unknown): unknown {
    const isArray = Array.isArray(value)
    if (isArray) {
      return value.map(expand)
    }
    const valueIsObject = isObject(value)
    if (!valueIsObject) {
      return value
    }
    if (typeof value.$ref === 'string') {
      const match = value.$ref.match(REF)
      if (match) {
        const key = `${match[1]}/${match[2]}`
        const alreadySeen = seen.has(key)
        if (alreadySeen) {
          return {
            $cycle: key,
          }
        }
        seen.add(key)
        const target = spec.sections[match[1]]?.[match[2]]
        const expanded = expand(target)
        seen.delete(key)
        return expanded
      }
    }
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        expand(item),
      ]),
    )
  }
  return stable(expand(spec.sections[section]?.[name]))
}

// Um nome é compartilhado quando toda audience que o declara tem a mesma
// assinatura; senão cada versão ganha o prefixo da sua audience.
const owners = new Map<string, Map<string, string[]>>()
for (const spec of specs) {
  for (const [section, entries] of Object.entries(spec.sections)) {
    for (const name of Object.keys(entries)) {
      const key = `${section}/${name}`
      const bySignature = owners.get(key) ?? new Map<string, string[]>()
      const sig = signature(spec, section, name)
      bySignature.set(sig, [
        ...(bySignature.get(sig) ?? []),
        spec.audience,
      ])
      owners.set(key, bySignature)
    }
  }
}

const renames = new Map<string, Map<string, string>>()
for (const spec of specs) {
  renames.set(spec.audience, new Map())
}
for (const [key, bySignature] of owners) {
  if (bySignature.size < 2) {
    continue
  }
  const [section, name] = [
    key.slice(0, key.indexOf('/')),
    key.slice(key.indexOf('/') + 1),
  ]
  for (const audiencesWithIt of bySignature.values()) {
    for (const audience of audiencesWithIt) {
      const renamed = `${pascal(audience)}${name}`
      const renamedTaken = owners.has(`${section}/${renamed}`)
      if (renamedTaken) {
        errors.push(
          `public/openapi/${audience}.json: components.${section}.${name} difere de outra audience e o nome com prefixo (${renamed}) já existe; renomeie um dos dois`,
        )
        continue
      }
      renames.get(audience)?.set(key, renamed)
    }
  }
}

if (errors.length > 0) {
  fail()
}

function rewrite(value: unknown, map: Map<string, string>): unknown {
  const isArray = Array.isArray(value)
  if (isArray) {
    return value.map((item) => rewrite(item, map))
  }
  const valueIsObject = isObject(value)
  if (!valueIsObject) {
    return value
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => {
      if (key === '$ref' && typeof item === 'string') {
        const match = item.match(REF)
        const renamed = match ? map.get(`${match[1]}/${match[2]}`) : undefined
        return [
          key,
          renamed ? `#/components/${match?.[1]}/${renamed}` : item,
        ]
      }
      return [
        key,
        rewrite(item, map),
      ]
    }),
  )
}

/** `security: [{ session: [] }]` cita o scheme pelo nome, não por `$ref`. */
function rewriteSecurity(value: unknown, map: Map<string, string>): unknown {
  const isArray = Array.isArray(value)
  if (!isArray) {
    return value
  }
  return value.map((requirement) => {
    const requirementIsObject = isObject(requirement)
    return requirementIsObject
      ? Object.fromEntries(
          Object.entries(requirement).map(([scheme, scopes]) => [
            map.get(`securitySchemes/${scheme}`) ?? scheme,
            scopes,
          ]),
        )
      : requirement
  })
}

const components: Record<string, Json> = {}
const paths: Json = {}
const templates = new Map<string, string>()
const tags: Json[] = []
const tagGroups: {
  name: string
  tags: string[]
}[] = []
const operationIds = new Map<string, string>()
const summary: string[] = []

for (const spec of specs) {
  const { audience } = spec
  const map = renames.get(audience) ?? new Map<string, string>()

  for (const [section, entries] of Object.entries(spec.sections)) {
    components[section] ??= {}
    for (const [name, body] of Object.entries(entries)) {
      const target = map.get(`${section}/${name}`) ?? name
      components[section][target] ??= rewrite(body, map)
    }
  }

  const doc = spec.doc
  const declared = new Map<string, Json>()
  const declaredTags = doc.tags
  const tagsIsArray = Array.isArray(declaredTags)
  for (const tag of tagsIsArray ? declaredTags : []) {
    const tagIsObject = isObject(tag)
    if (tagIsObject && typeof tag.name === 'string') {
      declared.set(tag.name, tag)
    }
  }

  // O prefixo da audience (`/api/v1/console`) sai do server e entra na rota, então
  // `/me` do console e `/me` do public não colidem.
  let server: Json | undefined
  const declaredServers = doc.servers
  const serversIsArray = Array.isArray(declaredServers)
  if (serversIsArray) {
    const firstServer = declaredServers[0]
    const firstServerIsObject = isObject(firstServer)
    if (firstServerIsObject) {
      server = firstServer
    }
  }
  let base = ''
  let servers: unknown
  if (server && typeof server.url === 'string') {
    const serverUrl = server.url
    const isPath = serverUrl.startsWith('/')
    const parsable = isPath ? false : URL.canParse(serverUrl)
    if (isPath) {
      base = serverUrl
    } else if (parsable) {
      const url = new URL(serverUrl)
      base = url.pathname
      servers = [
        {
          ...server,
          url: url.origin,
        },
      ]
    } else {
      errors.push(
        `public/openapi/${audience}.json: servers[0].url "${server.url}" não é uma URL nem um caminho; variáveis de server não são suportadas`,
      )
    }
  }
  base = base.replace(/\/$/, '')

  const used: string[] = []
  let operations = 0
  for (const [route, item] of Object.entries(
    isObject(doc.paths) ? doc.paths : {},
  )) {
    const itemIsObject = isObject(item)
    if (!itemIsObject) {
      continue
    }
    const path = `${base}${route}`
    // `/x/{id}` e `/x/{token}` são a mesma rota para o roteador.
    const template = path.replace(/\{[^}]+\}/g, '{}')
    const taken = templates.get(template)
    if (taken) {
      errors.push(
        `public/openapi/${audience}.json: rota ${path} colide com ${taken}`,
      )
      continue
    }
    templates.set(template, `${path} (${audience})`)

    const merged = rewrite(item, map) as Json
    if (merged.servers === undefined && servers !== undefined) {
      merged.servers = servers
    }
    for (const method of METHODS) {
      const operation = merged[method]
      const operationIsObject = isObject(operation)
      if (!operationIsObject) {
        continue
      }
      operations += 1
      const operationTags = operation.tags
      const operationTagsIsArray = Array.isArray(operationTags)
      const own = operationTagsIsArray
        ? operationTags.filter((t): t is string => typeof t === 'string')
        : []
      const names = (
        own.length > 0
          ? own
          : [
              'default',
            ]
      ).map((tag) => {
        const name = `${audience}/${tag}`
        const alreadyUsed = used.includes(name)
        if (!alreadyUsed) {
          used.push(name)
          tags.push({
            ...declared.get(tag),
            name,
            'x-displayName': tag,
          })
        }
        return name
      })
      if (typeof operation.operationId !== 'string') {
        errors.push(
          `public/openapi/${audience}.json: ${method.toUpperCase()} ${path} sem operationId — a página da operação é endereçada por ele`,
        )
      }
      const operationKey =
        typeof operation.operationId === 'string'
          ? `${audience}.${operation.operationId}`
          : undefined
      if (operationKey) {
        const where = `${method.toUpperCase()} ${path} (${audience})`
        const first = operationIds.get(operationKey)
        if (first) {
          errors.push(
            `operationId "${operationKey}" repetido: ${first} e ${where}`,
          )
        }
        operationIds.set(operationKey, where)
      }
      const security =
        operation.security === undefined ? doc.security : operation.security
      merged[method] = {
        ...operation,
        operationId: operationKey,
        security:
          security === undefined ? undefined : rewriteSecurity(security, map),
        tags: names,
      }
    }
    paths[path] = merged
  }
  tagGroups.push({
    name: title(audience),
    tags: used,
  })
  const declaredInfo = doc.info
  const infoIsObject = isObject(declaredInfo)
  const info = infoIsObject ? declaredInfo : {}
  const description = firstParagraph(info.description)
  summary.push(
    `- **${title(audience)}**${description ? ` — ${description}` : ''} (${operations === 1 ? '1 rota' : `${operations} rotas`}).`,
  )
}

if (errors.length > 0) {
  fail()
}

const reference = {
  components,
  info: {
    description: [
      'Uma seção por audience; cada uma tem a própria spec em `public/openapi/<audience>.json`, gerada pelo `apps/api`.',
      '',
      ...summary,
      '',
      'Toda resposta de erro tem o corpo `Exception`: `{ status_code, code, message }`.',
    ].join('\n'),
    title: 'API Reference',
    version: '',
  },
  openapi: '3.1.0',
  paths,
  tags,
  'x-tagGroups': tagGroups,
}

writeFileSync(REFERENCE_FILE, `${JSON.stringify(reference, null, 2)}\n`)

// ---------------------------------------------------------------------------
// Páginas: o sidebar é do docs. Audience → tag → operação, uma página por
// operação; o Scalar renderiza só o conteúdo dela.
// ---------------------------------------------------------------------------

function firstUpper(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function metaKey(key: string): string {
  const isIdentifier = /^[a-z_][a-z0-9_]*$/.test(key)
  return isIdentifier ? key : `'${key}'`
}

function quote(value: string): string {
  return `'${value.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`
}

function writeMeta(file: string, entries: string[]): void {
  writeFileSync(
    file,
    `// gerado por docs:sync — não editar.
import type { MetaRecord } from 'nextra'

const meta: MetaRecord = {
${entries.join('\n')}
}

export default meta
`,
  )
}

const OPERATION_THEME = `{
    theme: {
      layout: 'full',
      toc: false,
    },
    title: TITLE,
  },`

type Operation = {
  id: string
  method: string
  path: string
  summary: string
}

const byAudience = new Map<string, Map<string, Operation[]>>()
for (const [path, item] of Object.entries(paths)) {
  for (const method of METHODS) {
    const operation = (item as Json)[method]
    const operationIsObject = isObject(operation)
    if (!operationIsObject || typeof operation.operationId !== 'string') {
      continue
    }
    const [tag = 'default'] = (operation.tags as string[] | undefined) ?? []
    const [audience = '', name = 'default'] = tag.split('/')
    const tags = byAudience.get(audience) ?? new Map<string, Operation[]>()
    const list = tags.get(name) ?? []
    list.push({
      id: operation.operationId,
      method: method.toUpperCase(),
      path,
      summary:
        typeof operation.summary === 'string' && operation.summary
          ? operation.summary
          : operation.operationId,
    })
    tags.set(name, list)
    byAudience.set(audience, tags)
  }
}

rmSync(PAGES_DIR, {
  force: true,
  recursive: true,
})
mkdirSync(PAGES_DIR, {
  recursive: true,
})

const summaries = new Map(
  specs.map((spec) => {
    const info = spec.doc.info
    const infoIsObject = isObject(info)
    return [
      spec.audience,
      firstParagraph(infoIsObject ? info.description : ''),
    ]
  }),
)

writeFileSync(
  join(PAGES_DIR, 'index.mdx'),
  `---
title: Overview
description: As rotas de cada audience.
---

${GENERATED}

Cada audience é uma superfície da API, com a própria spec gerada pelo
\`apps/api\`. Toda resposta de erro tem o corpo \`Exception\`:
\`{ status_code, code, message }\`.

| Audience | Quem usa | Rotas |
|---|---|---|
${audiences
  .map(
    (audience) =>
      `| [${title(audience)}](/api-reference/${audience}) | ${summaries.get(audience) ?? ''} | ${[
        ...(byAudience.get(audience)?.values() ?? []),
      ].reduce((total, list) => total + list.length, 0)} |`,
  )
  .join('\n')}
`,
)

writeMeta(join(PAGES_DIR, '_meta.ts'), [
  `  '--tab': {\n    title: 'API Reference',\n    type: 'separator',\n  },`,
  `  index: 'Overview',`,
  ...audiences.map(
    (audience) => `  ${metaKey(audience)}: ${quote(title(audience))},`,
  ),
])

for (const audience of audiences) {
  const dir = join(PAGES_DIR, audience)
  const tags = byAudience.get(audience) ?? new Map<string, Operation[]>()
  mkdirSync(dir)

  writeFileSync(
    join(dir, 'index.mdx'),
    `---
title: Overview
description: ${JSON.stringify(`A audience ${title(audience)}: ${summaries.get(audience) ?? ''}.`)}
---

${GENERATED}

${summaries.get(audience) ?? ''}.

| Método | Rota | O que faz |
|---|---|---|
${[
  ...tags.entries(),
]
  .flatMap(([tag, list]) =>
    list.map(
      (operation) =>
        `| \`${operation.method}\` | \`${operation.path}\` | [${operation.summary}](/api-reference/${audience}/${slug(tag)}/${slug(operation.id)}) |`,
    ),
  )
  .join('\n')}
`,
  )

  writeMeta(join(dir, '_meta.ts'), [
    `  index: 'Overview',`,
    ...[
      ...tags.keys(),
    ].map((tag) => `  ${metaKey(slug(tag))}: ${quote(firstUpper(tag))},`),
  ])

  for (const [tag, list] of tags) {
    const tagDir = join(dir, slug(tag))
    mkdirSync(tagDir)
    // .tsx: o título no menu é o selo do método e o nome da operação.
    writeFileSync(
      join(tagDir, '_meta.tsx'),
      `// gerado por docs:sync — não editar.
import type { MetaRecord } from 'nextra'

import { EndpointTitle } from '@/components/endpoint-title'

const meta: MetaRecord = {
${list
  .map(
    (operation) =>
      `  ${metaKey(slug(operation.id))}: ${OPERATION_THEME.replace(
        'TITLE',
        `(\n      <EndpointTitle\n        method=${JSON.stringify(operation.method)}\n        title=${JSON.stringify(operation.summary)}\n      />\n    )`,
      )}`,
  )
  .join('\n')}
}

export default meta
`,
    )
    for (const operation of list) {
      writeFileSync(
        join(tagDir, `${slug(operation.id)}.mdx`),
        `---
title: ${JSON.stringify(operation.summary)}
description: ${JSON.stringify(`${operation.method} ${operation.path}`)}
header: false
---

${GENERATED}

<ApiReference operation=${JSON.stringify(operation.id)} spec="/api-reference.json" />
`,
      )
    }
  }
}

// ---------------------------------------------------------------------------
// Events: um grupo por domain (a primeira tag do canal), uma página por
// evento; o Scalar renderiza só o canal. O Overview (events/index.mdx) é à mão,
// menos a tabela de eventos, entre os dois marcadores abaixo.
// ---------------------------------------------------------------------------

const EVENTS_DIR = join(ROOT, 'content/events')
const EVENTS_OVERVIEW = join(EVENTS_DIR, 'index.mdx')
/** O que cabe numa célula sem o leitor parar nela. */
const CELL_LIMIT = 90
const EVENTS_TABLE_START = '{/* docs:sync events — início */}'
const EVENTS_TABLE_END = '{/* docs:sync events — fim */}'
let events = 0

function cell(value: string): string {
  return value.replaceAll('|', '\\|').replace(/\s+/g, ' ').trim()
}

type Channel = {
  key: string
  name: string
}

/**
 * Os handlers de cada evento, pela chave do canal. Os do projeto vêm do
 * `@Handler` de cada worker: o AsyncAPI nasce no `packages/events`, que não
 * enxerga os workers. O de um evento de lib é a operação `receive` do canal,
 * e o título dela começa pelo nome da classe. Um handler sem `event` nem
 * `events` à vista fica de fora: é rotina ou recebe tudo.
 */
function readConsumers(channels: Channel[], operations: Json): Consumers {
  const consumers: Consumers = new Map()
  const add = (key: string, handler: string) => {
    consumers.set(key, (consumers.get(key) ?? new Set()).add(handler))
  }

  for (const operation of Object.values(operations)) {
    const operationIsObject = isObject(operation)
    if (!operationIsObject || operation.action !== 'receive') {
      continue
    }
    const { channel, title } = operation
    const channelIsObject = isObject(channel)
    const reference =
      channelIsObject && typeof channel.$ref === 'string' ? channel.$ref : ''
    const [handler] = typeof title === 'string' ? title.split(' ') : []
    if (handler) {
      add(
        reference.replace(/^#\/channels\//, '').replaceAll('~1', '/'),
        handler,
      )
    }
  }

  const keys = new Map(
    channels.map(({ key }) => [
      slug(key),
      key,
    ]),
  )
  const workersExist = existsSync(WORKERS_DIR)
  const files = workersExist
    ? readdirSync(WORKERS_DIR, {
        encoding: 'utf8',
        recursive: true,
      }).filter((file) => file.endsWith('.handler.ts'))
    : []

  for (const file of files) {
    const source = readFileSync(join(WORKERS_DIR, file), 'utf8')
    for (const [, decorator = '', handler = ''] of source.matchAll(
      /^@Handler\(([\s\S]*?)^(?:export )?class (\w+)/gm,
    )) {
      const declared = /\bevents?: (\w+|\[[^\]]*\])/.exec(decorator)?.[1] ?? ''
      for (const event of declared.match(/\w+/g) ?? []) {
        const key = keys.get(slug(event))
        if (key) {
          add(key, handler)
        }
      }
    }
  }

  return consumers
}

type Consumers = Map<string, Set<string>>

/** `SendNotificationHandler` → "Send notification": em palavras, o nome quebra linha e cabe na coluna. */
function handlerTitle(name: string): string {
  return firstUpper(
    name
      .replace(/Handler$/, '')
      .replace(/(?!^)([A-Z])/g, ' $1')
      .toLowerCase(),
  )
}

/** Quem consome, até o limite de uma célula; os demais ficam recolhidos. */
function consumersCell(names: Iterable<string>): string {
  const titles = [
    ...names,
  ]
    .map(handlerTitle)
    .sort()
  if (titles.join(' · ').length <= CELL_LIMIT) {
    return titles.join(' · ') || 'Ninguém ainda.'
  }
  const [first, ...others] = titles
  return `${first} <details><summary>Mais ${others.length}</summary><ul>${others.map((title) => `<li>${title}</li>`).join('')}</ul></details>`
}

if (hasAsyncApi) {
  const doc = readJson(ASYNCAPI_FILE) as Json
  const domainTitles = (
    (await import(
      pathToFileURL(join(ROOT, 'content/domains/_meta.ts')).href
    )) as {
      default: Record<string, unknown>
    }
  ).default
  const byDomain = new Map<string, Channel[]>()
  for (const [key, value] of Object.entries(
    isObject(doc.channels) ? doc.channels : {},
  )) {
    let tags: unknown[] = []
    // O nome do evento é o do contrato (`iam.invitation_created`): o título
    // do canal, ou o address, ou a chave.
    let name = key
    const valueIsObject = isObject(value)
    if (valueIsObject) {
      const valueTags = value.tags
      const valueTagsIsArray = Array.isArray(valueTags)
      if (valueTagsIsArray) {
        tags = valueTags
      }
      if (typeof value.title === 'string' && value.title) {
        name = value.title
      } else if (typeof value.address === 'string' && value.address) {
        name = value.address
      }
    }
    const first = tags.find(isObject)
    const domain = typeof first?.name === 'string' ? slug(first.name) : 'outros'
    byDomain.set(domain, [
      ...(byDomain.get(domain) ?? []),
      {
        key,
        name,
      },
    ])
  }

  const consumers = readConsumers(
    [
      ...byDomain.values(),
    ].flat(),
    isObject(doc.operations) ? doc.operations : {},
  )

  const overviewExists = existsSync(EVENTS_OVERVIEW)
  const overview = overviewExists ? readFileSync(EVENTS_OVERVIEW, 'utf8') : ''
  const start = overview.indexOf(EVENTS_TABLE_START)
  const end = overview.indexOf(EVENTS_TABLE_END)
  if (start === -1 || end < start) {
    errors.push(
      `content/events/index.mdx: falta o bloco ${EVENTS_TABLE_START} … ${EVENTS_TABLE_END}, onde docs:sync escreve a tabela de eventos`,
    )
    fail()
  }

  for (const name of readdirSync(EVENTS_DIR)) {
    const file = join(EVENTS_DIR, name)
    if (name !== 'index.mdx' && name !== '_meta.ts') {
      rmSync(file, {
        force: true,
        recursive: true,
      })
    }
  }

  const domains = [
    ...byDomain.keys(),
  ].sort()
  const titleOf = (domain: string) => {
    const known = domainTitles[domain]
    return typeof known === 'string' ? known : firstUpper(domain)
  }
  writeMeta(join(EVENTS_DIR, '_meta.ts'), [
    `  '--tab': {\n    title: 'Events',\n    type: 'separator',\n  },`,
    `  index: 'Overview',`,
    ...domains.map(
      (domain) => `  ${metaKey(domain)}: ${quote(titleOf(domain))},`,
    ),
  ])

  const rows: string[] = []
  for (const domain of domains) {
    const dir = join(EVENTS_DIR, domain)
    const channels = byDomain.get(domain) ?? []
    const domainCell = domainTitles[domain]
      ? `[${titleOf(domain)}](/domains/${domain})`
      : titleOf(domain)
    mkdirSync(dir)
    writeMeta(
      join(dir, '_meta.ts'),
      channels.map(
        (channel) =>
          `  ${metaKey(slug(channel.key))}: ${OPERATION_THEME.replace('TITLE', quote(channel.name))}`,
      ),
    )
    for (const channel of channels) {
      events += 1
      writeFileSync(
        join(dir, `${slug(channel.key)}.mdx`),
        `---
title: ${JSON.stringify(channel.name)}
description: ${JSON.stringify(`O evento ${channel.name} e o seu payload, do contrato AsyncAPI.`)}
header: false
---

${GENERATED}

<ApiReference channel=${JSON.stringify(channel.key)} spec="/asyncapi/events.json" />
`,
      )
      rows.push(
        `| [\`${cell(channel.name)}\`](/events/${domain}/${slug(channel.key)}) | ${domainCell} | ${consumersCell(consumers.get(channel.key) ?? [])} |`,
      )
    }
  }

  writeFileSync(
    EVENTS_OVERVIEW,
    `${overview.slice(0, start + EVENTS_TABLE_START.length)}

| Evento | Domain | Quem consome |
|---|---|---|
${rows.join('\n')}

${overview.slice(end)}`,
  )
}

process.stdout.write(
  `✓ ${audiences.length} audience(s): ${audiences.join(', ')} → public/api-reference.json${hasAsyncApi ? `; ${events} evento(s) do AsyncAPI` : '; sem public/asyncapi/events.json'}\n`,
)
