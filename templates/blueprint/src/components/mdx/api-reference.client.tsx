'use client'

import { ApiReferenceReact } from '@scalar/api-reference-react'
import '@scalar/api-reference-react/style.css'
import { useTheme } from 'next-themes'
import { useEffect, useState } from 'react'

/**
 * Liga as variáveis do Scalar aos tokens do docs (global.css): neutral na
 * base, `--brand` como único acento. Os valores resolvem contra `:root` /
 * `.dark`, então light e dark seguem o tema sem duplicar nada aqui.
 */
const CUSTOM_CSS = `
.scalar-app, .scalar-api-reference {
  --scalar-font: var(--font-sans);
  --scalar-font-code: var(--font-mono);
  --scalar-radius: calc(var(--radius) * 0.6);
  --scalar-radius-lg: var(--radius);
  --scalar-radius-xl: calc(var(--radius) * 1.4);
  --scalar-custom-header-height: var(--nextra-navbar-height);
  --scalar-sidebar-width: 272px;
}
.light-mode, .dark-mode {
  --scalar-background-1: var(--background);
  --scalar-background-2: var(--muted);
  --scalar-background-3: var(--accent);
  --scalar-background-accent: var(--brand-soft);
  --scalar-color-1: var(--foreground);
  --scalar-color-2: var(--muted-foreground);
  --scalar-color-3: color-mix(in oklab, var(--muted-foreground) 80%, var(--background));
  --scalar-color-accent: var(--brand-strong);
  --scalar-link-color: var(--brand-strong);
  --scalar-link-color-hover: var(--foreground);
  --scalar-border-color: var(--border);
  --scalar-focus-color: var(--brand);
  --scalar-button-1: var(--primary);
  --scalar-button-1-color: var(--primary-foreground);
  --scalar-button-1-hover: color-mix(in oklab, var(--primary) 88%, var(--background));
  --scalar-color-green: var(--success);
  --scalar-color-red: var(--destructive);
  --scalar-color-yellow: var(--warning);
  --scalar-color-blue: var(--info);
  --scalar-color-orange: var(--warning);
  --scalar-color-purple: var(--brand-strong);
  --scalar-sidebar-background-1: var(--sidebar);
  --scalar-sidebar-color-1: var(--foreground);
  --scalar-sidebar-color-2: var(--muted-foreground);
  --scalar-sidebar-border-color: var(--border);
  --scalar-sidebar-item-hover-background: var(--accent);
  --scalar-sidebar-item-hover-color: var(--foreground);
  --scalar-sidebar-item-active-background: var(--brand-soft);
  --scalar-sidebar-color-active: var(--brand-strong);
  --scalar-sidebar-font-weight-active: 500;
  --scalar-sidebar-search-background: var(--background);
  --scalar-sidebar-search-border-color: var(--border);
  --scalar-sidebar-search-color: var(--muted-foreground);
  --scalar-sidebar-indent-border-active: var(--brand);
}
/* Só o conteúdo: o sidebar, a introdução e o cartão da tag são do docs. A
   operação é a única seção, sem divisores nem a folga de documento inteiro. */
.tag-section-container > section.section:first-child,
.introduction-section,
.t-doc__header {
  display: none !important;
}
.references-container,
.section-container,
section.section,
section.operation {
  border: 0 !important;
}
/* Alinhado ao breadcrumb do docs: sem a folga e o recuo de página inteira do
   Scalar. Entre as seções de um evento, espaço em vez de divisor. */
.references-container,
.section-container,
section.section,
section.operation,
.section-content {
  padding-inline: 0 !important;
}
section.section,
section.operation {
  padding-top: 0 !important;
  padding-bottom: 0 !important;
}
section.section + section.operation,
section.operation + section.operation {
  margin-top: 3rem;
}
`

type Json = Record<string, unknown>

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

/** A spec com uma só operação OpenAPI: o resto do documento não aparece na página. */
export function onlyOperation(doc: Json, operationId: string): Json {
  const paths: Json = {}
  for (const [path, item] of Object.entries((doc.paths ?? {}) as Json)) {
    const entry = item as Json
    for (const method of METHODS) {
      const operation = entry[method] as Json | undefined
      if (operation?.operationId === operationId) {
        // Os campos do caminho (`parameters`, `servers`…) valem para toda
        // operação dele: só os outros métodos saem.
        const shared = Object.fromEntries(
          Object.entries(entry).filter(
            ([key, value]) => value !== undefined && !METHODS.includes(key),
          ),
        )
        paths[path] = {
          ...shared,
          [method]: operation,
        }
      }
    }
  }
  // Só as tags da operação: uma tag sem operação vira uma seção vazia.
  const used = new Set(
    Object.values(paths).flatMap((item) =>
      METHODS.flatMap((method) => {
        const tags = ((item as Json)[method] as Json | undefined)?.tags
        return Array.isArray(tags) ? (tags as string[]) : []
      }),
    ),
  )
  return {
    ...doc,
    info: {
      ...(doc.info as Json),
      description: '',
    },
    paths,
    tags: ((doc.tags ?? []) as Json[]).filter((tag) =>
      used.has(tag.name as string),
    ),
    'x-tagGroups': undefined,
  }
}

/** A spec AsyncAPI com um só canal e as operações dele. */
function onlyChannel(doc: Json, channel: string): Json {
  const channels = (doc.channels ?? {}) as Json
  const operations = Object.fromEntries(
    Object.entries((doc.operations ?? {}) as Json).filter(
      ([, operation]) =>
        ((operation as Json).channel as Json | undefined)?.$ref ===
        `#/channels/${channel}`,
    ),
  )
  return {
    ...doc,
    channels: {
      [channel]: channels[channel],
    },
    info: {
      ...(doc.info as Json),
      description: '',
    },
    operations,
  }
}

/**
 * Uma busca por spec na vida da aba: o menu troca de operação e a próxima
 * página já encontra o documento, sem esperar a rede de novo.
 */
const specs = new Map<string, Promise<Json>>()

function loadSpec(url: string): Promise<Json> {
  let pending = specs.get(url)
  if (!pending) {
    pending = fetch(url).then((response) => response.json() as Promise<Json>)
    specs.set(url, pending)
  }
  return pending
}

type ApiReferenceClientProps = {
  /** Canal AsyncAPI que a página mostra. */
  channel?: string
  /** Operação OpenAPI (`operationId`) que a página mostra. */
  operation?: string
  /** Caminho servido de `public/`: `/api-reference.json` ou `/asyncapi/events.json`. */
  spec: string
}

/**
 * Só o conteúdo de uma operação ou de um evento, renderizado pelo Scalar. O
 * sidebar, a busca e a navegação são do docs (uma página por operação), então
 * o Scalar vem sem sidebar, sem busca, sem download e sem a introdução.
 */
export function ApiReferenceClient({
  channel,
  operation,
  spec,
}: ApiReferenceClientProps) {
  const { resolvedTheme } = useTheme()
  const mode = resolvedTheme === 'dark' ? 'dark' : 'light'
  const [content, setContent] = useState<Json>()

  useEffect(() => {
    let alive = true
    loadSpec(spec).then((doc) => {
      if (!alive) {
        return
      }
      setContent(
        operation
          ? onlyOperation(doc, operation)
          : channel
            ? onlyChannel(doc, channel)
            : doc,
      )
    })
    return () => {
      alive = false
    }
  }, [
    channel,
    operation,
    spec,
  ])

  if (!content) {
    return <div className="docs-api-reference__pending" />
  }

  return (
    <div className="docs-api-reference">
      <ApiReferenceReact
        configuration={{
          // Docs interno: sem chat de IA do Scalar e sem telemetria para fora.
          agent: {
            disabled: true,
          },
          content,
          customCss: CUSTOM_CSS,
          defaultOpenAllTags: true,
          documentDownloadType: 'none',
          forceDarkModeState: mode,
          hideClientButton: true,
          hideDarkModeToggle: true,
          hideModels: true,
          hideSearch: true,
          hideTestRequestButton: true,
          layout: 'modern',
          showDeveloperTools: 'never',
          showSidebar: false,
          telemetry: false,
          theme: 'none',
          withDefaultFonts: false,
        }}
        key={mode}
      />
    </div>
  )
}
