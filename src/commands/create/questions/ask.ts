import { styleText } from 'node:util'

import { isCancel, log, multiselect, select, text } from '@clack/prompts'

import {
  LOCALE_NAMES,
  type SupportedLocale,
} from '../../../workspace/locales.js'
import {
  appliesTo,
  invalidAppNames,
  invalidStages,
  problemOfTyped,
  viewOf,
} from './answers.js'
import {
  detailedApps,
  MAY_BE_EMPTY,
  peopleOf,
  QUESTIONS,
  suggestedDetail,
  TYPED,
} from './catalog.js'
import { copyOf, fill } from './copy/index.js'
import type { CreateCopy } from './copy/types.js'
import type {
  Answers,
  AnswersView,
  AppAccess,
  AppDetail,
  AppPeople,
  AppPlatform,
  Question,
  QuestionId,
} from './types.js'

export class CreatePromptCancelledError extends Error {
  constructor() {
    super('Operation cancelled')
    this.name = 'CreatePromptCancelledError'
  }
}

export function unwrapPrompt<T>(value: T | symbol): T {
  if (isCancel(value)) {
    throw new CreatePromptCancelledError()
  }

  return value
}

const LOCALE_QUESTIONS: readonly QuestionId[] = [
  'base_locale',
  'conversation_locale',
  'locales',
]

export function labelOf(
  copy: CreateCopy,
  id: QuestionId,
  value: string,
): string {
  if (LOCALE_QUESTIONS.includes(id)) {
    return LOCALE_NAMES[value as SupportedLocale]
  }

  return copy.questions[id].options?.[value]?.label ?? value
}

/** The recommended first, then the rest in the catalogue's order. */
function recommendedFirst(
  options: readonly string[],
  recommended: readonly string[],
): string[] {
  return [
    ...options.filter((option) => recommended.includes(option)),
    ...options.filter((option) => !recommended.includes(option)),
  ]
}

function choicesOf(question: Question, view: AnswersView, copy: CreateCopy) {
  const recommended = [
    question.fallback(view),
  ].flat() as string[]
  const pickable = (question.options ?? []).filter(
    (option) =>
      question.id !== 'base_locale' ||
      view.get('locales').includes(option as SupportedLocale),
  )
  const offered = pickable.filter((option) => !question.forced?.(view, option))
  const choices = recommendedFirst(offered, recommended).map((option) => {
    const reason = question.blocked?.(view, option)
    const own = copy.questions[question.id].options?.[option]?.hint
    const hint = [
      ...(recommended.includes(option)
        ? [
            copy.recommended,
          ]
        : []),
      ...(own
        ? [
            own,
          ]
        : []),
    ].join(' · ')

    return {
      disabled: reason !== undefined,
      hint: reason ? copy.reasons[reason] : hint || undefined,
      label: labelOf(copy, question.id, option),
      value: option,
    }
  })

  return {
    choices: question.typed
      ? [
          ...choices,
          {
            disabled: false,
            hint: undefined,
            label: copy.typeOther,
            value: TYPED,
          },
        ]
      : choices,
    forced: pickable.filter((option) => question.forced?.(view, option)),
    recommended,
  }
}

function splitList(value: string): string[] {
  return value
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
}

function normalizeTyped(id: QuestionId, value: string): string {
  const trimmed = value.trim()

  return id === 'country' ? trimmed.toUpperCase() : trimmed
}

function validateTypedList(
  id: QuestionId,
  copy: CreateCopy,
): (value: string | undefined) => string | undefined {
  return (value) => {
    const entries = splitList(value ?? '')
    const invalid =
      id === 'stages' ? invalidStages(entries) : invalidAppNames(entries)

    if (invalid.length === 0) {
      return undefined
    }

    return fill(
      copy.problems[id === 'stages' ? 'stage_name' : 'app_name'],
      'values',
      invalid.join(', '),
    )
  }
}

async function askText(
  question: Question,
  view: AnswersView,
  copy: CreateCopy,
): Promise<string> {
  const fallback = question.fallback(view) as string
  const value = unwrapPrompt(
    await text({
      defaultValue: fallback,
      // Unlike the lists, a text prompt draws no guide on its second line.
      message: messageOf(question, copy).replace(
        '\n',
        `\n${styleText('gray', '│')}  `,
      ),
      placeholder: fallback,
      validate: (typed) => {
        const problem = problemOfTyped(
          question.id,
          normalizeTyped(question.id, typed ?? '') || fallback,
        )

        return problem ? copy.problems[problem] : undefined
      },
    }),
  )

  return normalizeTyped(question.id, value) || fallback
}

function messageOf(question: Question, copy: CreateCopy): string {
  const { about, ask } = copy.questions[question.id]

  return `${ask}\n${about}`
}

/** Left empty, a typed value goes back to the recommended answer. */
async function askTyped(
  question: Question,
  view: AnswersView,
  copy: CreateCopy,
): Promise<string> {
  const fallback = question.fallback(view) as string
  const value = unwrapPrompt(
    await text({
      message: copy.questions[question.id].typed as string,
      validate: (typed) => {
        const normalized = normalizeTyped(question.id, typed ?? '')
        const problem =
          normalized === ''
            ? undefined
            : problemOfTyped(question.id, normalized)

        return problem ? copy.problems[problem] : undefined
      },
    }),
  )

  return normalizeTyped(question.id, value ?? '') || fallback
}

async function askOne(
  question: Question,
  view: AnswersView,
  copy: CreateCopy,
): Promise<string> {
  const { choices, recommended } = choicesOf(question, view, copy)
  const picked = unwrapPrompt(
    await select<string>({
      initialValue: recommended[0],
      message: messageOf(question, copy),
      options: choices,
      showInstructions: false,
    }),
  )

  return picked === TYPED ? askTyped(question, view, copy) : picked
}

async function askMany(
  question: Question,
  view: AnswersView,
  copy: CreateCopy,
): Promise<string[]> {
  const { choices, forced, recommended } = choicesOf(question, view, copy)
  const open = choices.filter((choice) => !choice.disabled)
  const always = forced.map((option) => {
    const reason = question.forced?.(view, option)

    return `${labelOf(copy, question.id, option)} (${reason ? copy.reasons[reason] : ''})`
  })
  const message = [
    messageOf(question, copy),
    ...(always.length > 0
      ? [
          `${copy.alwaysOn}: ${always.join(', ')}`,
        ]
      : []),
  ].join('\n')
  const picked = unwrapPrompt(
    await multiselect<string>({
      initialValues: open
        .map((choice) => choice.value)
        .filter((option) => recommended.includes(option)),
      message,
      options: choices,
      required: forced.length === 0 && !MAY_BE_EMPTY.includes(question.id),
      showInstructions: false,
    }),
  )

  if (!picked.includes(TYPED)) {
    return [
      ...forced,
      ...picked,
    ]
  }

  const typed = unwrapPrompt(
    await text({
      message: copy.questions[question.id].typed as string,
      validate: validateTypedList(question.id, copy),
    }),
  )

  return [
    ...forced,
    ...picked.filter((option) => option !== TYPED),
    ...splitList(typed ?? ''),
  ]
}

/** The questions of one app: what it is, whether it opens signed out, who uses it. What `given` holds is not asked. */
export async function askAppDetail(
  app: string,
  suggested: AppDetail,
  copy: CreateCopy,
  people: readonly AppPeople[],
  given: Partial<AppDetail> = {},
): Promise<AppDetail> {
  const platform =
    given.platform ??
    unwrapPrompt(
      await select<AppPlatform>({
        initialValue: suggested.platform,
        message: `${fill(copy.appPlatformAsk, 'app', app)}\n${copy.questions.app_details.about}`,
        options: recommendedFirst(Object.keys(copy.appPlatform), [
          suggested.platform,
        ]).map((value) => ({
          label: copy.appPlatform[value as AppPlatform],
          value: value as AppPlatform,
        })),
        showInstructions: false,
      }),
    )
  const access =
    given.access ??
    unwrapPrompt(
      await select<AppAccess>({
        initialValue: suggested.access,
        message: `${fill(copy.appAccessAsk, 'app', app)}\n${copy.appAccessAbout}`,
        options: recommendedFirst(Object.keys(copy.appAccess), [
          suggested.access,
        ]).map((value) => ({
          label: copy.appAccess[value as AppAccess],
          value: value as AppAccess,
        })),
        showInstructions: false,
      }),
    )
  const only = people.length === 1 ? people[0] : undefined

  return {
    access,
    people:
      given.people ??
      only ??
      unwrapPrompt(
        await select<AppPeople>({
          initialValue: suggested.people,
          message: fill(copy.appPeopleAsk, 'app', app),
          options: recommendedFirst(people, [
            suggested.people,
          ]).map((value) => ({
            label: copy.appPeople[value as AppPeople],
            value: value as AppPeople,
          })),
          showInstructions: false,
        }),
      ),
    platform,
  }
}

async function askApps(
  view: AnswersView,
  copy: CreateCopy,
): Promise<Record<string, AppDetail>> {
  const details: Record<string, AppDetail> = {}

  for (const app of detailedApps(view)) {
    details[app] = await askAppDetail(
      app,
      suggestedDetail(view, app),
      copy,
      peopleOf(view, app),
    )
  }

  return details
}

function askQuestion(
  question: Question,
  view: AnswersView,
  copy: CreateCopy,
): Promise<unknown> {
  if (question.kind === 'text') {
    return askText(question, view, copy)
  }

  if (question.kind === 'apps') {
    return askApps(view, copy)
  }

  return question.kind === 'many'
    ? askMany(question, view, copy)
    : askOne(question, view, copy)
}

/**
 * Asks every question that applies and was not answered on the command line.
 * The first one picks the language of all the others.
 */
export async function askAnswers(
  given: Partial<Answers>,
): Promise<Partial<Answers>> {
  const answers: Partial<Answers> = {
    ...given,
  }
  let group: string | undefined
  let introduced = false

  for (const question of QUESTIONS) {
    const view = viewOf(answers)
    const answered = answers[question.id] !== undefined

    if (answered || !appliesTo(question, view)) {
      continue
    }

    const copy = copyOf(view.get('conversation_locale'))

    // Said in the language picked, so after the question that picks it.
    if (!introduced && question.group !== 'conversation') {
      introduced = true
      log.message(copy.intro)
    }

    if (question.group !== group) {
      group = question.group
      log.step(copy.groups[question.group])
    }

    Object.assign(answers, {
      [question.id]: await askQuestion(question, view, copy),
    })
  }

  return answers
}
