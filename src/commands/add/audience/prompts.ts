import { cancel, confirm, intro, isCancel, note, text } from '@clack/prompts'

import { isKebabCase } from '../../../workspace/names.js'
import { requireWorkspaceRoot } from '../../../workspace/root.js'
import { viewOf } from '../../create/questions/answers.js'
import {
  askAppDetail,
  CreatePromptCancelledError,
} from '../../create/questions/ask.js'
import { peopleOf, suggestedDetail } from '../../create/questions/catalog.js'
import { copyOf, fill } from '../../create/questions/copy/index.js'
import { readAnswers } from '../../create/questions/file.js'
import type { AnswersView, AppDetail } from '../../create/questions/types.js'
import { reservedReason } from './add-audience.js'
import { type AudienceCopy, audienceCopyOf } from './audience-copy.js'
import type { AddAudienceOptions, ParsedAddAudienceOptions } from './types.js'

export class AddAudiencePromptCancelledError extends Error {
  constructor() {
    super('Operation cancelled')
    this.name = 'AddAudiencePromptCancelledError'
  }
}

function giveUp(copy: AudienceCopy): never {
  cancel(copy.cancelled)
  throw new AddAudiencePromptCancelledError()
}

function unwrapPrompt<T>(value: T | symbol, copy: AudienceCopy): T {
  return isCancel(value) ? giveUp(copy) : value
}

function problemOfName(
  value: string | undefined,
  copy: AudienceCopy,
): string | undefined {
  if (!value || !isKebabCase(value)) {
    return copy.nameInvalid
  }

  return reservedReason(value) ? copy.nameTaken : undefined
}

function assertName(name: string, copy: AudienceCopy): void {
  const problem = problemOfName(name, copy)

  if (problem) {
    throw new Error(problem)
  }
}

function assertPeople(
  view: AnswersView,
  name: string,
  people: AppDetail['people'] | undefined,
  copy: AudienceCopy,
): void {
  const possible = peopleOf(view, name)

  if (people !== undefined && !possible.includes(people)) {
    throw new Error(fill(copy.peopleInvalid, 'values', possible.join(', ')))
  }
}

/** What the flags answered; a question without one is asked. */
function givenDetail({
  access,
  people,
  platform,
}: ParsedAddAudienceOptions): Partial<AppDetail> {
  return {
    ...(access
      ? {
          access,
        }
      : {}),
    ...(people
      ? {
          people,
        }
      : {}),
    ...(platform
      ? {
          platform,
        }
      : {}),
  }
}

async function askDetail(
  view: AnswersView,
  name: string,
  given: Partial<AppDetail>,
  copy: AudienceCopy,
): Promise<AppDetail> {
  try {
    return await askAppDetail(
      name,
      suggestedDetail(view, name),
      copyOf(view.get('conversation_locale')),
      peopleOf(view, name),
      given,
    )
  } catch (error) {
    if (error instanceof CreatePromptCancelledError) {
      return giveUp(copy)
    }

    throw error
  }
}

/** Asks what the flags left open, in the language `create` was answered in. */
export async function completeAddAudienceOptions(
  parsed: ParsedAddAudienceOptions,
  workingDirectory: string,
): Promise<Omit<AddAudienceOptions, 'workingDirectory'>> {
  const view = viewOf(
    await readAnswers(await requireWorkspaceRoot(workingDirectory)),
  )
  const spoken = view.get('conversation_locale')
  const copy = audienceCopyOf(spoken)
  const words = copyOf(spoken)
  const given = givenDetail(parsed)

  const rest = {
    install: parsed.install,
    localRoot: parsed.localRoot,
    permissions: parsed.permissions,
  }

  if (parsed.yes) {
    if (!parsed.name) {
      throw new Error('--yes requires an audience name')
    }

    assertName(parsed.name, copy)
    assertPeople(view, parsed.name, given.people, copy)

    return {
      ...rest,
      detail: {
        access: 'private',
        people: suggestedDetail(view, parsed.name).people,
        platform: 'web',
        ...given,
      },
      name: parsed.name,
    }
  }

  intro('Turystack')

  const name =
    parsed.name ??
    unwrapPrompt(
      await text({
        message: copy.nameAsk,
        placeholder: 'checkout',
        validate: (value) => problemOfName(value, copy),
      }),
      copy,
    )

  assertName(name, copy)
  assertPeople(view, name, given.people, copy)

  const detail = await askDetail(view, name, given, copy)

  note(
    [
      words.appPlatform[detail.platform],
      words.appAccess[detail.access],
      words.appPeople[detail.people],
    ].join('\n'),
    name,
  )

  const confirmed = unwrapPrompt(
    await confirm({
      active: words.active,
      inactive: words.inactive,
      initialValue: true,
      message: copy.confirm,
    }),
    copy,
  )

  if (!confirmed) {
    return giveUp(copy)
  }

  return {
    ...rest,
    detail,
    name,
  }
}
