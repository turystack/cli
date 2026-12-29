import { accountsOf, viewOf, warningsOf } from './answers.js'
import { labelOf } from './ask.js'
import { notBuiltYet } from './built.js'
import type { CreateCopy } from './copy/types.js'
import type { Answers, QuestionId } from './types.js'

function rowOf(
  given: Partial<Answers>,
  copy: CreateCopy,
  id: QuestionId,
): string {
  const values = [
    viewOf(given).get(id),
  ].flat() as string[]

  return values.map((value) => labelOf(copy, id, value)).join(', ') || copy.none
}

/** What the person reads before saying yes: the choices, the accounts to open and what to watch for. */
export function summaryOf(given: Partial<Answers>, copy: CreateCopy): string {
  const labels = Object.entries(copy.summaryLabels) as [
    QuestionId,
    string,
  ][]
  const width = Math.max(...labels.map(([, label]) => label.length)) + 2
  const warnings = warningsOf(given)
  const pending = notBuiltYet(given)

  return [
    ...labels
      .filter(([id]) => given[id] !== undefined)
      .map(([id, label]) => `${label.padEnd(width)}${rowOf(given, copy, id)}`),
    '',
    `${copy.accounts}: ${accountsOf(given).join(', ')}`,
    ...(warnings.length > 0
      ? [
          '',
          copy.warningsTitle,
          ...warnings.map((id) => `· ${copy.warnings[id]}`),
        ]
      : []),
    ...(pending.length > 0
      ? [
          '',
          copy.notBuilt,
          ...pending.map((id) => `· ${copy.questions[id].ask}`),
        ]
      : []),
  ].join('\n')
}
