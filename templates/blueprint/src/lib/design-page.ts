export type DesignApp = {
  name: string
  url: string
}

export type DesignSession = 'mocked' | 'flow'

export const AUTH_APP = 'auth'

/** Onde o iframe de um app começa: o próprio app, ou a entrada do `auth` no modo `flow`. */
export function entryOf(
  app: DesignApp,
  apps: DesignApp[],
  session: DesignSession,
): string {
  const auth = apps.find(({ name }) => name === AUTH_APP)
  const throughSignIn = session === 'flow' && app.name !== AUTH_APP && auth

  return throughSignIn ? auth.url : app.url
}

export type DesignOperation = {
  method: string
  operationId: string
  path: string
  scenario: string
  scenarios: string[]
  summary: string
}

/** Uma operação da audience do app, tenha a tela chamado ou não. */
export type DesignCatalogueOperation = Omit<DesignOperation, 'scenario'> & {
  /** O assunto: a tag do OpenAPI (`PartnerMember`). */
  subject: string
}

export type DesignPage = {
  operations: DesignOperation[]
  path: string
  url: string
}

export type DesignAppRecord = {
  origin: string
  page: string
  pages: DesignPage[]
}

export type DesignContract = {
  active: Record<string, string>
  apps: DesignAppRecord[]
  audiences: string[]
  routes: number
  title: string
}

export const DESIGN_PAGE_MESSAGE = 'turystack:design-page'

export function originOf(url: string): string {
  return new URL(url).origin
}

/** A URL de um aviso de navegação vindo de `origin`; qualquer outra coisa é ignorada. */
export function reportedPage(
  data: unknown,
  origin: string,
): string | undefined {
  if (
    typeof data !== 'object' ||
    data === null ||
    (
      data as {
        type?: unknown
      }
    ).type !== DESIGN_PAGE_MESSAGE
  ) {
    return undefined
  }

  const url = (
    data as {
      url?: unknown
    }
  ).url

  try {
    if (typeof url !== 'string') {
      return undefined
    }
    const sameOrigin = originOf(url) === origin
    return sameOrigin ? url : undefined
  } catch {
    return undefined
  }
}

export type CurrentPage = {
  operations: DesignOperation[]
  path?: string
  url: string
}

/**
 * A página aberta num app: a que o app avisou por `postMessage`, senão a do
 * último pedido que o mock recebeu dele, senão a entrada do app.
 */
export function currentPage(
  contract: DesignContract | null | undefined,
  entry: string,
  reported?: string,
): CurrentPage {
  const opened = originOf(reported ?? entry)
  const record = contract?.apps.find(({ origin }) => origin === opened)
  const path = reported ? new URL(reported).pathname : record?.page
  const page = record?.pages.find((candidate) => candidate.path === path)

  return {
    operations: page?.operations ?? [],
    path,
    url: reported ?? page?.url ?? entry,
  }
}

export const DEFAULT_SCENARIO = 'default'

/** Um nome técnico para ler: `organization_setup` e `PartnerMember` viram "Organization setup" e "Partner member". */
export function readableName(name: string): string {
  const words = name
    .replaceAll('_', ' ')
    .replaceAll(
      /([a-z\d])([A-Z])/g,
      (_, before: string, after: string) => `${before} ${after.toLowerCase()}`,
    )

  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`
}

const FIRST_SCENARIOS = [
  DEFAULT_SCENARIO,
  'empty',
  'error',
]
/** As recusas que toda rota tem: por último, para não esconder os cenários próprios. */
const LAST_SCENARIOS = [
  'denied',
  'unauthorized',
]

export function orderScenarios(scenarios: string[]): string[] {
  const first = FIRST_SCENARIOS.filter((name) => scenarios.includes(name))
  const last = LAST_SCENARIOS.filter((name) => scenarios.includes(name))

  return [
    ...first,
    ...scenarios.filter(
      (name) => !(first.includes(name) || last.includes(name)),
    ),
    ...last,
  ]
}

export type ScenarioChoice = {
  operationId: string
  scenario: string
}

export type PageState = {
  applied: boolean
  /** Um cenário por leitura da página; a que não tem o estado responde `default`. */
  choices: ScenarioChoice[]
  name: string
  /** Quantas leituras têm o estado. */
  reads: number
}

const PAGE_STATES = [
  ...FIRST_SCENARIOS,
  'denied',
]

/**
 * Os estados que valem para a página inteira. `unauthorized` fica de fora: ele
 * tira a pessoa da página. Sem nada além do `default`, não há o que escolher.
 */
export function pageStates(operations: DesignOperation[]): PageState[] {
  const reads = operations.filter(({ method }) => method === 'GET')
  const states = PAGE_STATES.map((name) => {
    const choices = reads.map(({ operationId, scenarios }) => ({
      operationId,
      scenario: scenarios.includes(name) ? name : DEFAULT_SCENARIO,
    }))

    return {
      applied: reads.every(
        ({ scenario }, index) => scenario === choices[index]?.scenario,
      ),
      choices,
      name,
      reads: reads.filter(({ scenarios }) => scenarios.includes(name)).length,
    }
  }).filter(({ reads: count }) => count > 0)

  return states.length > 1 ? states : []
}

export function matchesSearch(
  operation: Omit<DesignOperation, 'scenario'> & {
    subject?: string
  },
  search: string,
): boolean {
  const text = [
    operation.summary,
    operation.operationId,
    operation.path,
    operation.subject ? readableName(operation.subject) : '',
    ...operation.scenarios.map(readableName),
  ]
    .join(' ')
    .toLowerCase()

  return search
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word))
}

/** As operações por assunto, em ordem alfabética. */
export function groupBySubject<
  Operation extends {
    subject: string
  },
>(
  operations: Operation[],
): [
  string,
  Operation[],
][] {
  const groups = new Map<string, Operation[]>()

  for (const operation of operations) {
    groups.set(operation.subject, [
      ...(groups.get(operation.subject) ?? []),
      operation,
    ])
  }

  return [
    ...groups,
  ].sort(([left], [right]) => left.localeCompare(right))
}
