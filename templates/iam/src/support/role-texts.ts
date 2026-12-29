// turystack:file-if content_inputs
import {
  type CuratedTextValues,
  runInLocale,
} from '@turystack/nestjs-database'
import { pick } from '@turystack/utils'

import {
  CONTENT_LOCALES,
  CONTENT_REFERENCE_LOCALE,
  type ContentTexts,
} from '__SCOPE__/database'

import type { Role, RoleTexts } from '@/entities/role/index.js'

type RoleWords = Pick<Role, 'description' | 'name'>

type TextChange = {
  after: Partial<ContentTexts> | null
  before: Partial<ContentTexts> | null
}

/** The words of a role in the language the row keeps as its reference. */
export function referenceOfRoleTexts(texts: RoleTexts): RoleWords {
  return {
    description: texts.description?.[CONTENT_REFERENCE_LOCALE] ?? null,
    name: texts.name[CONTENT_REFERENCE_LOCALE],
  }
}

/** The texts as the row takes them, every language at once; no description, none to write. */
export function curatedRoleTexts(texts: RoleTexts): CuratedTextValues {
  return {
    ...(texts.description && {
      description: {
        sourceLocale: CONTENT_REFERENCE_LOCALE,
        texts: texts.description,
      },
    }),
    name: {
      sourceLocale: CONTENT_REFERENCE_LOCALE,
      texts: texts.name,
    },
  }
}

/** The role's words in every language, one read of its row in each. */
export async function readRoleTexts(
  read: () => Promise<RoleWords>,
): Promise<RoleTexts> {
  const name: Record<string, string> = {}
  const description: Record<string, string> = {}

  for (const locale of CONTENT_LOCALES) {
    const role = await runInLocale(locale, read)

    name[locale] = role.name

    if (role.description !== null) {
      description[locale] = role.description
    }
  }

  const described = Object.keys(description).length > 0

  return {
    description: described ? (description as ContentTexts) : null,
    name: name as ContentTexts,
  }
}

function changeOf(
  before: ContentTexts | null,
  after: ContentTexts | null,
): TextChange | undefined {
  const changed = CONTENT_LOCALES.filter(
    (locale) => before?.[locale] !== after?.[locale],
  )

  return changed.length === 0
    ? undefined
    : {
        after: after && pick(after, changed),
        before: before && pick(before, changed),
      }
}

/** What an edit changes of a role's words: each field, only in the languages that changed. */
export function changedRoleTexts(
  before: RoleTexts,
  after: RoleTexts,
): Partial<Record<keyof RoleTexts, TextChange>> {
  const description = changeOf(before.description, after.description)
  const name = changeOf(before.name, after.name)

  return {
    ...(description && {
      description,
    }),
    ...(name && {
      name,
    }),
  }
}
