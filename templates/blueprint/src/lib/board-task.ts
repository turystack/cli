import { hasWords } from './search-text'

export const STATUSES = [
  'open',
  'doing',
  'blocked',
  'done',
  'superseded',
] as const

export type Status = (typeof STATUSES)[number]

export const TOUCH_FIELDS = [
  'apps',
  'apis',
  'domains',
  'consumers',
  'schedules',
  'events',
] as const

export type TouchField = (typeof TOUCH_FIELDS)[number]

export const CASE_LEVELS = [
  'unit',
  'database',
  'component',
  'e2e',
] as const

export const CASE_STATES = [
  'planned',
  'passed',
  'failed',
] as const

export type CaseState = (typeof CASE_STATES)[number]

export const PARTS = [
  'contract',
  'frontend-draft',
  'backend',
  'frontend',
  'e2e',
] as const

export type Part = (typeof PARTS)[number]

export const PART_STATUSES = [
  'open',
  'doing',
  'done',
] as const

export type PartStatus = (typeof PART_STATUSES)[number]

export const MODES = [
  'together',
  'talk',
] as const

export type Mode = (typeof MODES)[number]

export const SIZES = [
  'small',
  'medium',
  'large',
] as const

export type Size = (typeof SIZES)[number]

/** Quem responde por cada parte e o que vem antes dela, como o `turystack-proof` lê. */
const PART_RULES: Record<
  Part,
  {
    after: Part[]
    lead: string
  }
> = {
  backend: {
    after: [
      'contract',
    ],
    lead: 'Framer',
  },
  contract: {
    after: [],
    lead: 'Framer',
  },
  e2e: {
    after: [
      'backend',
      'frontend',
    ],
    lead: 'Commissioner',
  },
  frontend: {
    after: [
      'contract',
      'frontend-draft',
    ],
    lead: 'Finisher',
  },
  'frontend-draft': {
    after: [],
    lead: 'Finisher',
  },
}

/** Em `together`, o contrato e o rascunho da tela são a própria conversa. */
const IN_CONVERSATION: Part[] = [
  'contract',
  'frontend-draft',
]

export const EVIDENCE_EXTENSIONS = {
  gif: [
    'gif',
    'webp',
  ],
  image: [
    'jpg',
    'png',
    'webp',
  ],
  video: [
    'mp4',
    'webm',
  ],
} as const

export type EvidenceKind = keyof typeof EVIDENCE_EXTENSIONS

/** Um caso com tela traz só `from` (`.review/cases/<feature>.json#<id>`): o texto é o do arquivo. */
export type Case = {
  from?: string
  id: string
  level: (typeof CASE_LEVELS)[number]
  proves?: string | null
  state: CaseState
  /** O arquivo do teste, a partir da raiz do repositório. */
  test?: string
  text?: string
}

/** `file` e `poster` são relativos a `.board`. */
export type Evidence = {
  caption: string
  file: string
  kind: EvidenceKind
  poster?: string
}

export type HistoryEntry = {
  at?: string
  by?: string
  status?: string
}

/** `id`, `title` e `places` faltam quando a parte tem um item só. */
export type Subtask = {
  doneAt?: string
  /** `T-48.2`: a task e o lugar na lista. */
  id?: string
  part: Part
  /** As pastas que só este pedaço escreve enquanto outros andam. */
  places?: string[]
  startedAt?: string
  status: PartStatus
  title?: string
}

export type Delivery = {
  at?: string
  report?: string
  specHash?: string
}

export type Task = {
  approvedAt?: string | null
  approvedBy?: string | null
  blockedBy?: string | null
  cases: Case[]
  covers: string[]
  deliveries: Delivery[]
  dependsOn: string[]
  designValidatedAt?: string | null
  designValidatedBy?: string | null
  /** `<página>#<primeira célula da linha de Por que existe>`. */
  discovery?: string
  evidence: Evidence[]
  history: HistoryEntry[]
  id: string
  impact?: Record<string, string[] | undefined>
  intent: string
  milestone?: string
  mode?: Mode
  /** O `user.name` do git de quem responde pela task; nunca um e-mail. */
  owner: string
  size?: Size
  status: Status
  /** O contrato, os pedaços e a prova; uma mudança pequena não tem nenhum. */
  subtasks?: Subtask[]
  supersededBy?: string | null
  title: string
  touches: Record<TouchField, string[]>
}

type Entry = Record<string, unknown>

function isEntry(value: unknown): value is Entry {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

function isTextList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isText)
}

function isOneOf(options: readonly string[], value: unknown): boolean {
  return typeof value === 'string' && options.includes(value)
}

function caseProblem(value: unknown): string | undefined {
  if (!isEntry(value) || !isText(value.id)) {
    return 'cases: a case needs an id'
  }
  if (!isText(value.text) && !isText(value.from)) {
    return `${value.id}: text or from is missing`
  }
  if (!isOneOf(CASE_LEVELS, value.level)) {
    return `${value.id}: level is ${CASE_LEVELS.join(', ')}`
  }
  if (!isOneOf(CASE_STATES, value.state)) {
    return `${value.id}: state is ${CASE_STATES.join(', ')}`
  }
  return undefined
}

function evidenceProblem(value: unknown, id: string): string | undefined {
  if (!isEntry(value) || !isText(value.file)) {
    return 'evidence: file is missing'
  }
  const { caption, file, kind, poster } = value
  const folder = `evidence/${id}/`
  if (!isOneOf(Object.keys(EVIDENCE_EXTENSIONS), kind)) {
    return `${file}: kind is ${Object.keys(EVIDENCE_EXTENSIONS).join(', ')}`
  }
  const extensions = EVIDENCE_EXTENSIONS[kind as EvidenceKind]
  if (!isOneOf(extensions, file.split('.').at(-1))) {
    return `${file}: ${kind} is ${extensions.join(', ')}`
  }
  if (!isText(caption)) {
    return `${file}: caption is missing`
  }
  // Sem quadro parado, quem pede menos movimento não teria o que ver.
  if (kind !== 'image' && !isText(poster)) {
    return `${file}: poster is missing`
  }
  const paths = isText(poster)
    ? [
        file,
        poster,
      ]
    : [
        file,
      ]
  return paths.every(
    (path) => path.startsWith(folder) && !path.split('/').includes('..'),
  )
    ? undefined
    : `${file}: evidence lives in ${folder}`
}

function partProblem(value: unknown): string | undefined {
  if (!isEntry(value) || !isOneOf(PARTS, value.part)) {
    return `subtasks: part is ${PARTS.join(', ')}`
  }
  const name = isText(value.id) ? value.id : value.part
  if (!isOneOf(PART_STATUSES, value.status)) {
    return `${name}: status is ${PART_STATUSES.join(', ')}`
  }
  for (const field of [
    'id',
    'title',
  ]) {
    if (value[field] !== undefined && !isText(value[field])) {
      return `${name}: ${field} is a text`
    }
  }
  return value.places === undefined || isTextList(value.places)
    ? undefined
    : `${name}: places is a list of folders`
}

/** Dois itens da mesma parte só se distinguem pelo id. */
function repeatedPartProblem(subtasks: unknown[]): string | undefined {
  const entries = subtasks.filter(isEntry)
  const unnamed = entries.find(
    ({ id, part }) =>
      !isText(id) && entries.filter((entry) => entry.part === part).length > 1,
  )
  return unnamed
    ? `subtasks: ${unnamed.part} appears more than once and needs an id in each`
    : undefined
}

/** O que está errado no arquivo de uma task; vazio quando ele segue o contrato. */
export function taskProblems(value: unknown, id: string): string[] {
  if (!isEntry(value)) {
    return [
      'not an object',
    ]
  }
  const problems: string[] = []
  const requireThat = (holds: boolean, problem: string) => {
    if (!holds) {
      problems.push(problem)
    }
  }
  const touches = value.touches

  requireThat(value.id === id, `id must be ${id}, as in the file name`)
  requireThat(isText(value.title), 'title is missing')
  requireThat(isText(value.intent), 'intent is missing')
  requireThat(
    isText(value.owner) && !value.owner.includes('@'),
    'owner is a git user.name, never an e-mail',
  )
  requireThat(
    isOneOf(STATUSES, value.status),
    `status is ${STATUSES.join(', ')}`,
  )
  requireThat(
    isEntry(touches) &&
      TOUCH_FIELDS.every((field) => isTextList(touches[field])),
    `touches needs the lists ${TOUCH_FIELDS.join(', ')}`,
  )
  for (const field of [
    'covers',
    'dependsOn',
  ]) {
    requireThat(isTextList(value[field]), `${field} is a list of ids`)
  }
  for (const field of [
    'cases',
    'evidence',
    'deliveries',
    'history',
  ]) {
    const list = value[field]
    requireThat(
      Array.isArray(list) && list.every(isEntry),
      `${field} is a list`,
    )
  }
  requireThat(
    value.subtasks === undefined || Array.isArray(value.subtasks),
    'subtasks is a list',
  )
  requireThat(
    value.mode === undefined || isOneOf(MODES, value.mode),
    `mode is ${MODES.join(', ')}`,
  )
  requireThat(
    value.size === undefined || isOneOf(SIZES, value.size),
    `size is ${SIZES.join(', ')}`,
  )
  for (const field of [
    'discovery',
    'milestone',
  ]) {
    requireThat(
      value[field] === undefined || isText(value[field]),
      `${field} is a text`,
    )
  }
  const itemProblems = [
    ...(Array.isArray(value.cases) ? value.cases.map(caseProblem) : []),
    ...(Array.isArray(value.evidence)
      ? value.evidence.map((entry) => evidenceProblem(entry, id))
      : []),
    ...(Array.isArray(value.subtasks)
      ? [
          ...value.subtasks.map(partProblem),
          repeatedPartProblem(value.subtasks),
        ]
      : []),
  ].filter((problem) => problem !== undefined)

  return [
    ...problems,
    ...itemProblems,
  ]
}

function taskNumber(id: string): number {
  const match = /^T-(\d+)$/.exec(id)
  return match ? Number(match[1]) : Number.POSITIVE_INFINITY
}

export function byTaskId(
  left: Pick<Task, 'id'>,
  right: Pick<Task, 'id'>,
): number {
  return taskNumber(left.id) - taskNumber(right.id)
}

/** `2026-09-14` → `14/09/2026`; o que não for data ISO volta como veio. */
export function formatDate(value: string | null | undefined): string {
  if (!value) {
    return ''
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value
}

export type RuleLink = {
  href?: string
  id: string
  state: 'live' | 'retired' | 'unknown'
}

export type TaskTest = {
  id: string
  level: string
  rule?: RuleLink
  state: CaseState
  test?: string
  text: string
}

export type TaskEvidence = {
  caption: string
  /** Falta quando o arquivo não está no disco. */
  href?: string
  kind: EvidenceKind
  name: string
  poster?: string
}

export type TaskReport = {
  at?: string
  /** Falta quando o arquivo não está no disco. */
  href?: string
}

/** O que identifica um item na tela: o id e o título, quando ele tem. */
export type PartName = Pick<Subtask, 'id' | 'part' | 'title'>

export type Wait = PartName | 'approval' | 'validation'

export type TaskPart = Subtask & {
  lead: string
  /** Falta quando o arquivo não está no disco. */
  reportHref?: string
  /** Vazio quando já pode começar; falta quando a parte não está para começar. */
  waitsFor?: Wait[]
}

function waitsOf(
  {
    approvedBy,
    designValidatedBy,
    impact,
    mode,
    status: taskStatus,
    subtasks = [],
  }: Pick<
    Task,
    | 'approvedBy'
    | 'designValidatedBy'
    | 'impact'
    | 'mode'
    | 'status'
    | 'subtasks'
  >,
  { part, status }: Subtask,
): Wait[] | undefined {
  const isMoving = taskStatus === 'open' || taskStatus === 'doing'
  if (!isMoving || status !== 'open') {
    return undefined
  }
  const parts = subtasks
    .filter(
      (before) =>
        PART_RULES[part].after.includes(before.part) &&
        before.status !== 'done',
    )
    .map(({ id, part: name, title }) => ({
      id,
      part: name,
      title,
    }))
  const inConversation = mode === 'together' && IN_CONVERSATION.includes(part)
  if (parts.length > 0 || inConversation) {
    return parts
  }
  const reachesDesign =
    (impact?.screens ?? []).length > 0 || (impact?.operations ?? []).length > 0
  const owesValidation =
    mode === 'together' && reachesDesign && !designValidatedBy

  return [
    ...(approvedBy
      ? []
      : [
          'approval' as const,
        ]),
    ...(owesValidation
      ? [
          'validation' as const,
        ]
      : []),
  ]
}

/** `backend`, ou `2` (de `T-48.2`) quando a parte tem vários itens. */
function reportName(subtasks: Subtask[], { id, part }: Subtask): string {
  const isOnly =
    subtasks.filter((subtask) => subtask.part === part).length === 1
  return isOnly ? part : (id?.split('.').at(-1) ?? part)
}

export function partsOf(
  task: Task,
  hrefOf: (file: string) => string | undefined,
): TaskPart[] {
  const subtasks = task.subtasks ?? []
  return subtasks.map((subtask) => ({
    ...subtask,
    lead: PART_RULES[subtask.part].lead,
    reportHref: hrefOf(
      `reports/${task.id}/${reportName(subtasks, subtask)}.json`,
    ),
    waitsFor: waitsOf(task, subtask),
  }))
}

export type DiscoveryLink = {
  href?: string
  name: string
}

/** A task com tudo o que o painel mostra já lido do disco. */
export type TaskView = Omit<
  Task,
  | 'cases'
  | 'covers'
  | 'deliveries'
  | 'discovery'
  | 'evidence'
  | 'impact'
  | 'subtasks'
> & {
  discovery?: DiscoveryLink
  evidence: TaskEvidence[]
  parts: TaskPart[]
  reports: TaskReport[]
  rules: RuleLink[]
  tests: TaskTest[]
}

export type BoardFilters = {
  domain: string
  milestone: string
  owner: string
  search: string
  /** `app:console`, `api:console`, `consumers`, `schedules` ou `events`. */
  type: string
}

function touchesType(task: TaskView, type: string): boolean {
  const [kind = '', name] = type.split(':')
  if (kind === 'app' && name) {
    return task.touches.apps.includes(name)
  }
  if (kind === 'api' && name) {
    return task.touches.apis.includes(name)
  }
  return isOneOf(TOUCH_FIELDS, kind)
    ? task.touches[kind as TouchField].length > 0
    : false
}

export function matches(
  task: TaskView,
  { domain, milestone, owner, search, type }: BoardFilters,
): boolean {
  if (owner && task.owner !== owner) {
    return false
  }
  if (milestone && task.milestone !== milestone) {
    return false
  }
  if (domain && !task.touches.domains.includes(domain)) {
    return false
  }
  if (type && !touchesType(task, type)) {
    return false
  }
  return hasWords(
    [
      task.id,
      task.title,
      task.intent,
      task.owner,
      task.milestone ?? '',
      ...task.rules.map(({ id }) => id),
      ...TOUCH_FIELDS.flatMap((field) => task.touches[field]),
    ],
    search,
  )
}
