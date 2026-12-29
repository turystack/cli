import {
  detailedApps,
  phoneUse,
  provesEmail,
  provesPhone,
  QUESTIONS,
  signsInByProvider,
  signsUpByForm,
  suggestedDetail,
  writesNativeApp,
} from './catalog.js'
import type {
  Answers,
  AnswersView,
  ProblemId,
  Question,
  QuestionId,
  WarningId,
} from './types.js'

const NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u
const COLOR = /^#[0-9a-f]{6}$/iu
const COUNTRY = /^[A-Z]{2}$/u
const DOMAIN = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/u
const STAGE = /^[a-z]{3}$/u

/** Names the repository already gives to something else; `support` and `test` are folders of the API's E2E. */
const TAKEN_APPS = [
  'api',
  'auth',
  'backoffice',
  'blueprint',
  'console',
  'customer',
  'support',
  'test',
  'workers',
]

const SOCIAL = [
  'google',
  'apple',
  'microsoft',
  'facebook',
]

const QUESTION_BY_ID = new Map(
  QUESTIONS.map((question) => [
    question.id,
    question,
  ]),
)

export function questionOf(id: QuestionId): Question {
  return QUESTION_BY_ID.get(id) as Question
}

function unique(values: readonly string[]): string[] {
  return [
    ...new Set(values),
  ]
}

/** A version walks dev, the typed ones, stg and prd, in this order. */
function orderStages(picked: readonly string[]): string[] {
  const typed = picked.filter(
    (stage) =>
      ![
        'dev',
        'stg',
        'prd',
      ].includes(stage),
  )

  return unique([
    ...picked.filter((stage) => stage === 'dev'),
    ...typed,
    ...picked.filter((stage) => stage === 'stg'),
    'prd',
  ])
}

/**
 * The answers given, read as a whole: an option the other answers block is
 * left out, one they force is in, and a question with no answer has its
 * default. The same reading serves the prompts, the file and the generator.
 */
export function viewOf(given: Partial<Answers>): AnswersView {
  const view: AnswersView = {
    get: (id) => {
      const question = questionOf(id)
      const value = given[id] ?? question.fallback(view)

      if (id === 'stages') {
        return orderStages(value as string[]) as never
      }

      if (id === 'app_details') {
        const chosen = value as Answers['app_details']

        return Object.fromEntries(
          detailedApps(view).map((app) => [
            app,
            chosen[app] ?? suggestedDetail(view, app),
          ]),
        ) as never
      }

      if (question.kind !== 'many') {
        return value as never
      }

      const picked = value as string[]
      const forced = (question.options ?? []).filter((option) =>
        question.forced?.(view, option),
      )

      const chosen = unique([
        ...picked.filter((option) => !question.blocked?.(view, option)),
        ...forced,
      ])
      const known = (question.options ?? []).filter((option) =>
        chosen.includes(option),
      )

      // The catalogue's order, whatever the order of the clicks; typed ones last.
      return unique([
        ...known,
        ...chosen,
      ]) as never
    },
  }

  return view
}

export function appliesTo(question: Question, view: AnswersView): boolean {
  return question.applies ? question.applies(view) : true
}

/** Every question that applies, answered. What a hidden question held is dropped. */
export function completeAnswers(given: Partial<Answers>): Partial<Answers> {
  const view = viewOf(given)

  return Object.fromEntries(
    QUESTIONS.filter((question) => appliesTo(question, view)).map(
      (question) => [
        question.id,
        view.get(question.id),
      ],
    ),
  )
}

export type Problem = {
  id: ProblemId
  question: QuestionId
  values?: string[]
}

export function invalidAppNames(names: readonly string[]): string[] {
  return names.filter((name) => !NAME.test(name) || TAKEN_APPS.includes(name))
}

export function invalidStages(stages: readonly string[]): string[] {
  return stages.filter((stage) => !STAGE.test(stage))
}

/** One typed value against its own shape. */
export function problemOfTyped(
  id: QuestionId,
  value: string,
): ProblemId | undefined {
  if (id === 'name' && !NAME.test(value)) {
    return 'name'
  }

  if (id === 'color' && !COLOR.test(value)) {
    return 'color'
  }

  if (id === 'country' && !COUNTRY.test(value)) {
    return 'country'
  }

  if (id === 'domain' && value !== '' && !DOMAIN.test(value)) {
    return 'domain'
  }

  return undefined
}

/** What makes the answers impossible to build together. */
export function problemsOf(given: Partial<Answers>): Problem[] {
  const view = viewOf(given)
  const problems: Problem[] = []

  for (const id of [
    'name',
    'color',
    'country',
    'domain',
  ] as const) {
    const problem = problemOfTyped(id, view.get(id))

    if (problem) {
      problems.push({
        id: problem,
        question: id,
      })
    }
  }

  const apps = invalidAppNames(view.get('other_apps'))
  const stages = invalidStages(view.get('stages'))
  const signIn = view.get('sign_in')
  const invitation = questionOf('invite_channels')

  if (view.get('locales').length === 0) {
    problems.push({
      id: 'locales_empty',
      question: 'locales',
    })
  }

  if (view.get('apps').length + view.get('other_apps').length === 0) {
    problems.push({
      id: 'apps_empty',
      question: 'apps',
    })
  }

  if (apps.length > 0) {
    problems.push({
      id: 'app_name',
      question: 'other_apps',
      values: apps,
    })
  }

  if (stages.length > 0) {
    problems.push({
      id: 'stage_name',
      question: 'stages',
      values: stages,
    })
  }

  if (appliesTo(invitation, view) && view.get('invite_channels').length === 0) {
    problems.push({
      id: 'invite_empty',
      question: 'invite_channels',
    })
  }

  if (signIn.length === 0) {
    problems.push({
      id: 'sign_in_empty',
      question: 'sign_in',
    })
  }

  // A code to a contact the account may not have lets nobody in the first time.
  if (signIn.length > 0 && !signsUpByForm(view) && !signsInByProvider(view)) {
    problems.push({
      id: 'sign_in_unreachable',
      question: 'sign_in',
    })
  }

  if (signIn.includes('password') && !provesEmail(view) && !provesPhone(view)) {
    problems.push({
      id: 'recovery_impossible',
      question: 'sign_in',
    })
  }

  return problems
}

/** What the person should know before saying yes. */
export function warningsOf(given: Partial<Answers>): WarningId[] {
  const view = viewOf(given)
  const signIn = view.get('sign_in')
  const channels = view.get('channels')
  const social = signIn.filter((way) => SOCIAL.includes(way))
  const teamInvites = appliesTo(questionOf('invite_channels'), view)
  const rules: [
    WarningId,
    boolean,
  ][] = [
    [
      'whatsapp_account',
      channels.includes('whatsapp'),
    ],
    [
      'ses_sandbox',
      channels.includes('email') && view.get('email_provider') === 'ses',
    ],
    [
      'link_forwarded',
      teamInvites && view.get('invite_channels').includes('link'),
    ],
    [
      'phone_after_social',
      phoneUse(view) === 'required' && social.length > 0,
    ],
    [
      'apple_with_social',
      writesNativeApp(view) && social.length > 0 && !social.includes('apple'),
    ],
    [
      'redis_cost',
      view.get('idempotency_store') === 'redis',
    ],
    [
      'stage_cost',
      view.get('stages').length > 1,
    ],
    [
      'serverless_unproven',
      view.get('hosting') === 'serverless',
    ],
  ]

  return rules.filter(([, applies]) => applies).map(([id]) => id)
}

const PROVIDER_ACCOUNTS: Record<string, string> = {
  anthropic: 'Anthropic',
  apple: 'Apple Developer',
  facebook: 'Meta for Developers',
  gemini: 'Google AI',
  google: 'Google Cloud',
  microsoft: 'Microsoft Entra',
  openai: 'OpenAI',
}

/** The accounts to open outside, by their own names. */
export function accountsOf(given: Partial<Answers>): string[] {
  const view = viewOf(given)
  const native = writesNativeApp(view)
  const translates = appliesTo(questionOf('translation_provider'), view)

  return unique([
    'AWS',
    'GitHub',
    ...(view.get('channels').includes('whatsapp')
      ? [
          'Meta (WhatsApp)',
        ]
      : []),
    ...view.get('sign_in').flatMap((way) => PROVIDER_ACCOUNTS[way] ?? []),
    ...(native
      ? [
          'Apple Developer',
          'Google Play',
        ]
      : []),
    ...(translates
      ? [
          PROVIDER_ACCOUNTS[view.get('translation_provider')] as string,
        ]
      : []),
  ])
}

function assertOptions(question: Question, values: readonly unknown[]): void {
  for (const value of values) {
    const known = question.options?.includes(value as string)
    const typed = question.typed && typeof value === 'string'

    if (!known && !typed) {
      throw new Error(
        `${question.id}: ${JSON.stringify(value)} is not one of ${question.options?.join(', ')}`,
      )
    }
  }
}

const PLATFORMS = [
  'web',
  'native',
  'both',
]
const ACCESSES = [
  'private',
  'public',
]
const PEOPLE = [
  'team',
  'customer',
  'platform',
]

function assertAppDetails(value: unknown): void {
  const valid =
    typeof value === 'object' &&
    value !== null &&
    Object.values(value).every(
      (detail) =>
        ACCESSES.includes(detail?.access) &&
        PLATFORMS.includes(detail?.platform) &&
        PEOPLE.includes(detail?.people),
    )

  if (!valid) {
    throw new Error(
      `app_details: each app needs platform (${PLATFORMS.join(', ')}), access (${ACCESSES.join(', ')}) and people (${PEOPLE.join(', ')})`,
    )
  }
}

/** Reads `--answers`: a key it does not know, or a value no question offers, is refused by name. */
export function parseAnswers(source: string): Partial<Answers> {
  const parsed: unknown = JSON.parse(source)

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('The answers file is a JSON object, one key per question.')
  }

  for (const [id, value] of Object.entries(parsed)) {
    const question = QUESTION_BY_ID.get(id as QuestionId)

    if (!question) {
      throw new Error(`"${id}" is not a question of create.`)
    }

    if (question.kind === 'apps') {
      assertAppDetails(value)
    } else if (question.kind === 'many') {
      if (!Array.isArray(value)) {
        throw new Error(`${id} takes a list.`)
      }

      assertOptions(
        question,
        value.filter((entry) => !(id === 'stages' && entry === 'prd')),
      )
    } else if (typeof value !== 'string') {
      throw new Error(`${id} takes a text.`)
    } else if (question.kind === 'one') {
      assertOptions(question, [
        value,
      ])
    }
  }

  return parsed as Partial<Answers>
}

/** A file says what it wants: an answer the others rule out is named, never dropped in silence. */
export function assertAnswersFit(given: Partial<Answers>): void {
  const view = viewOf(given)

  for (const id of Object.keys(given) as QuestionId[]) {
    const question = questionOf(id)

    if (!appliesTo(question, view)) {
      throw new Error(`${id} does not apply to the other answers.`)
    }

    const values = [
      given[id],
    ].flat()
    const blocked = values.filter(
      (value) => typeof value === 'string' && question.blocked?.(view, value),
    )

    if (blocked.length > 0) {
      throw new Error(
        `${id}: ${blocked.join(', ')} does not fit the other answers.`,
      )
    }
  }

  const missing = QUESTIONS.find(
    (question) =>
      question.required &&
      appliesTo(question, view) &&
      given[question.id] === undefined,
  )

  if (missing) {
    throw new Error(
      `${missing.id} is missing: the other answers need one of ${missing.options?.join(', ')}.`,
    )
  }
}
