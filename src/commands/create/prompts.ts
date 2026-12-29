import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import { cancel, confirm, intro, log, note } from '@clack/prompts'

import {
  assertAnswersFit,
  completeAnswers,
  parseAnswers,
  problemsOf,
} from './questions/answers.js'
import {
  askAnswers,
  CreatePromptCancelledError,
  unwrapPrompt,
} from './questions/ask.js'
import { copyOf, fill } from './questions/copy/index.js'
import { summaryOf } from './questions/summary.js'
import type { Answers } from './questions/types.js'
import type { CreateWorkspaceOptions, ParsedCreateOptions } from './types.js'

function assertPossible(answers: Partial<Answers>): void {
  const copy = copyOf(answers.conversation_locale ?? 'pt-br')
  const problems = problemsOf(answers)

  if (problems.length > 0) {
    throw new Error(
      problems
        .map(({ id, values }) =>
          fill(copy.problems[id], 'values', (values ?? []).join(', ')),
        )
        .join('\n'),
    )
  }
}

async function readAnswersFile(
  file: string,
  workingDirectory: string,
): Promise<Partial<Answers>> {
  const source = await readFile(resolve(workingDirectory, file), 'utf8')

  return parseAnswers(source)
}

/** Without a person to ask: the file and the flags answer, and the recommended fills the rest. */
async function answerAlone(
  parsed: ParsedCreateOptions,
  workingDirectory: string,
): Promise<Partial<Answers>> {
  const written = parsed.answersFile
    ? await readAnswersFile(parsed.answersFile, workingDirectory)
    : {}
  const given = {
    ...written,
    ...parsed.given,
  }

  if (!given.name) {
    throw new Error('--yes and --answers require a repository name')
  }

  assertAnswersFit(given)

  return completeAnswers(given)
}

async function answerTogether(
  parsed: ParsedCreateOptions,
): Promise<Partial<Answers>> {
  // Refused before the first question, not after the last.
  assertPossible(parsed.given)
  intro('Turystack')

  const answers = completeAnswers(await askAnswers(parsed.given))
  const copy = copyOf(answers.conversation_locale ?? 'pt-br')

  assertPossible(answers)
  note(summaryOf(answers, copy), copy.summary)

  const confirmed = unwrapPrompt(
    await confirm({
      active: copy.active,
      inactive: copy.inactive,
      initialValue: true,
      message: copy.confirm,
    }),
  )

  if (!confirmed) {
    cancel(copy.cancelled)
    throw new CreatePromptCancelledError()
  }

  return answers
}

export async function completeCreateOptions(
  parsed: ParsedCreateOptions,
  workingDirectory: string,
): Promise<Omit<CreateWorkspaceOptions, 'workingDirectory'>> {
  const alone = parsed.yes || parsed.answersFile !== undefined
  const answers = alone
    ? await answerAlone(parsed, workingDirectory)
    : await answerTogether(parsed)

  assertPossible(answers)

  if (alone) {
    log.message(
      summaryOf(answers, copyOf(answers.conversation_locale ?? 'pt-br')),
    )
  }

  return {
    answers,
    localRoot: parsed.localRoot,
  }
}

export { CreatePromptCancelledError }
