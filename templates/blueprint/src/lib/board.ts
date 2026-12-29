import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import {
  byTaskId,
  type Case,
  type DiscoveryLink,
  partsOf,
  type RuleLink,
  type Status,
  type Task,
  type TaskView,
  taskProblems,
} from './board-task'
import { resolveRetiredIds, retiredEntries } from './retired-ids'

export {
  formatDate,
  STATUSES,
} from './board-task'

export type BoardProblem = {
  file: string
  message: string
}

export type Board = {
  /** Os arquivos fora do contrato, com o motivo: ficam fora do board e o resto segue. */
  problems: BoardProblem[]
  tasks: Task[]
}

const ROOT = process.cwd()
const REPOSITORY = resolve(/*turbopackIgnore: true*/ ROOT, '..')
export const BOARD_DIRECTORY = join(REPOSITORY, '.board')
const DOMAINS_DIRECTORY = resolve(ROOT, 'content/domains')
const RETIRED_IDS_FILE = resolve(ROOT, 'ids-retired.json')
const TASK_FILE = /^(T-[1-9]\d*)\.json$/

function readTask(
  file: string,
  id: string,
): {
  problems: string[]
  task?: Task
} {
  try {
    const value: unknown = JSON.parse(readFileSync(file, 'utf8'))
    const problems = taskProblems(value, id)
    return problems.length > 0
      ? {
          problems,
        }
      : {
          problems,
          task: value as Task,
        }
  } catch {
    // Quase sempre um conflito de merge ainda aberto.
    return {
      problems: [
        'not valid JSON',
      ],
    }
  }
}

/** Um arquivo por task em `tasks/`: duas pessoas nunca escrevem no mesmo. */
export function readBoard(directory: string = BOARD_DIRECTORY): Board {
  const folder = join(directory, 'tasks')
  const board: Board = {
    problems: [],
    tasks: [],
  }
  if (!existsSync(folder)) {
    return board
  }
  for (const name of readdirSync(folder).sort()) {
    const isJson = name.endsWith('.json')
    if (!isJson) {
      continue
    }
    const id = TASK_FILE.exec(name)?.[1]
    if (!id) {
      board.problems.push({
        file: name,
        message: 'the name is T-<n>.json',
      })
      continue
    }
    const { problems, task } = readTask(join(folder, name), id)
    if (task) {
      board.tasks.push(task)
    }
    if (problems.length > 0) {
      board.problems.push({
        file: name,
        message: problems.join('; '),
      })
    }
  }
  board.tasks.sort(byTaskId)
  return board
}

/** A data mais recente do board: histórico, partes, aprovações e entregas. */
export function lastUpdate(board: Board): string | undefined {
  const dates = board.tasks.flatMap((task) => [
    ...task.history.map((entry) => entry.at),
    ...(task.subtasks ?? []).flatMap(({ doneAt, startedAt }) => [
      startedAt,
      doneAt,
    ]),
    ...task.deliveries.map((delivery) => delivery.at),
    task.approvedAt,
    task.designValidatedAt,
  ])
  return dates
    .filter((date): date is string => typeof date === 'string' && date !== '')
    .sort()
    .at(-1)
}

export type BoardSummary = {
  active: number
  counts: Map<Status, number>
  done: number
  percent: number
  updated: string | undefined
}

/** O resumo que a entrada e a página do board mostram: contagem e progresso. */
export function summarize(board: Board): BoardSummary {
  const counts = new Map<Status, number>()
  for (const { status } of board.tasks) {
    counts.set(status, (counts.get(status) ?? 0) + 1)
  }
  const done = counts.get('done') ?? 0
  const active = board.tasks.length - (counts.get('superseded') ?? 0)
  return {
    active,
    counts,
    done,
    percent: active > 0 ? Math.round((done / active) * 100) : 0,
    updated: lastUpdate(board),
  }
}

/** O endereço de um arquivo de `.board`; nada quando ele não está no disco. */
function fileHref(file: string | undefined): string | undefined {
  const path = file?.replace(/^\.?\//, '')
  return path && existsSync(join(BOARD_DIRECTORY, path))
    ? `/board/${path}`
    : undefined
}

type DeclaredId = {
  /** A página que declara o id; no retirado, a do substituto, quando há. */
  href?: string
  retired: boolean
}

const PREFIX = /\*\*Prefixo:\*\*\s*`([A-Z][A-Z0-9]*)`/
const ID = /^([A-Z][A-Z0-9]*)-(?:AC-)?[1-9]\d*$/
const ROW = /^\|\s*`?([A-Z][A-Z0-9]*-(?:AC-)?[1-9]\d*)`?\s*\|/
const BULLET = /^\s*[-*]\s+`([A-Z][A-Z0-9]*-(?:AC-)?[1-9]\d*)`/

/**
 * Os ids que as páginas de `content/domains/<d>/` declaram, cada um apontando
 * para a página que o declara. Só conta o id cujo prefixo é o do domain
 * (`**Prefixo:** \`IAM\`` no Overview dele).
 */
function declaredIds(): Map<string, DeclaredId> {
  const declared = new Map<string, DeclaredId>()
  const domainsExist = existsSync(DOMAINS_DIRECTORY)
  if (!domainsExist) {
    return declared
  }

  for (const domain of readdirSync(DOMAINS_DIRECTORY, {
    withFileTypes: true,
  })) {
    const isDirectory = domain.isDirectory()
    if (!isDirectory) {
      continue
    }
    const folder = join(DOMAINS_DIRECTORY, domain.name)
    const overview = join(folder, 'index.mdx')
    const overviewExists = existsSync(overview)
    const prefix = overviewExists
      ? PREFIX.exec(readFileSync(overview, 'utf8'))?.[1]
      : undefined
    if (!prefix) {
      continue
    }

    for (const page of readdirSync(folder).filter((name) =>
      name.endsWith('.mdx'),
    )) {
      const slug = page.replace(/\.mdx$/, '')
      const href =
        slug === 'index'
          ? `/domains/${domain.name}`
          : `/domains/${domain.name}/${slug}`

      for (const line of readFileSync(join(folder, page), 'utf8').split('\n')) {
        const match = ROW.exec(line) ?? BULLET.exec(line)
        const id = match?.[1]
        if (!id) {
          continue
        }
        const idPrefix = ID.exec(id)?.[1]
        if (idPrefix !== prefix) {
          continue
        }
        const alreadyDeclared = declared.has(id)
        if (alreadyDeclared) {
          continue
        }
        declared.set(id, {
          href,
          retired: false,
        })
      }
    }
  }

  for (const [id, entry] of resolveRetiredIds(
    retiredEntries(RETIRED_IDS_FILE),
    (id) => declared.get(id)?.href,
  )) {
    declared.set(id, entry)
  }

  return declared
}

/** O caso que veio de uma tela tem o texto no arquivo dela, em `.review/cases`. */
function caseText({ from, text }: Case): string {
  const [file, id] = from?.split('#') ?? []
  if (!file || !id) {
    return text ?? ''
  }
  try {
    const { cases } = JSON.parse(
      readFileSync(resolve(/*turbopackIgnore: true*/ REPOSITORY, file), 'utf8'),
    ) as {
      cases: {
        given: string
        id: string
        then: string
      }[]
    }
    const found = cases.find((entry) => entry.id === id)
    return found ? `${found.given} → ${found.then}` : (from ?? '')
  } catch {
    return from ?? ''
  }
}

const DISCOVERY = /^blueprint\/(content\/(.+?)(?:\/index)?\.mdx)#(.+)$/

/** A descoberta aponta para a linha dela em *Por que existe*, na página do domain. */
function discoveryLink(discovery: string): DiscoveryLink {
  const [, file, page, name] = DISCOVERY.exec(discovery) ?? []
  if (!file || !name) {
    return {
      name: discovery,
    }
  }
  const onDisk = existsSync(join(/*turbopackIgnore: true*/ ROOT, file))
  return {
    href: onDisk ? `/${page}#por-que-existe` : undefined,
    name,
  }
}

/** As tasks prontas para a tela: textos, regras e arquivos já resolvidos. */
export function taskViews(board: Board): TaskView[] {
  const declared = declaredIds()
  // Um intervalo (`ADV-1..ADV-24`) aponta para a página do primeiro id.
  const ruleLink = (id: string): RuleLink => {
    const entry = declared.get(id.split('..')[0] ?? id)
    if (!entry) {
      return {
        id,
        state: 'unknown',
      }
    }
    return {
      href: entry.href,
      id,
      state: entry.retired ? 'retired' : 'live',
    }
  }

  return board.tasks.map((source) => {
    const {
      cases,
      covers,
      deliveries,
      discovery,
      evidence,
      impact: _impact,
      subtasks: _subtasks,
      ...task
    } = source
    return {
      ...task,
      discovery: discovery ? discoveryLink(discovery) : undefined,
      evidence: evidence.map(({ caption, file, kind, poster }) => ({
        caption,
        href: fileHref(file),
        kind,
        name: file,
        poster: fileHref(poster),
      })),
      parts: partsOf(source, fileHref),
      reports: deliveries.map(({ at, report }) => ({
        at,
        href: fileHref(report),
      })),
      rules: covers.map(ruleLink),
      tests: cases.map((entry) => ({
        id: entry.id,
        level: entry.level,
        rule: entry.proves ? ruleLink(entry.proves) : undefined,
        state: entry.state,
        test: entry.test,
        text: caseText(entry),
      })),
    }
  })
}
