// turystack:file-if content_inputs
import { mapValues } from '@turystack/utils'

import { applicationLocales } from '@/support/application-locales/application-locales.constants.js'

import type {
  LanguageTexts,
  RoleTexts,
  RoleTextsDraft,
  RoleTextsIssue,
} from '@/features/role/support/role-texts/role-texts.types.js'

const DESCRIPTION_LENGTH = 280

const NAME_LENGTH = 80

/** The same text in every language of the product. */
export function everyLanguage(text: string): LanguageTexts {
  return Object.fromEntries(
    applicationLocales.map((locale) => [
      locale,
      text,
    ]),
  ) as LanguageTexts
}

/** What a form opens on: the role's words, or a blank of each. */
export function roleTextsDraftOf(texts?: RoleTexts): RoleTextsDraft {
  return {
    description: texts?.description ?? everyLanguage(''),
    name: texts?.name ?? everyLanguage(''),
  }
}

/** What a form sends: trimmed, and no description when every language is blank. */
export function roleTextsOf(draft: RoleTextsDraft): RoleTexts {
  const description = mapValues(draft.description, (text) => text.trim())
  const described = Object.values(description).some((text) => text !== '')

  return {
    description: described ? description : null,
    name: mapValues(draft.name, (text) => text.trim()),
  }
}

/** What still keeps the words from being saved, language by language. */
export function roleTextsIssuesOf(draft: RoleTextsDraft): RoleTextsIssue[] {
  const { description, name } = roleTextsOf(draft)

  return applicationLocales.flatMap((locale) => {
    const issues: RoleTextsIssue[] = []

    if (name[locale] === '' || name[locale].length > NAME_LENGTH) {
      issues.push({
        field: 'name',
        locale,
        reason: name[locale] === '' ? 'missing' : 'too_long',
      })
    }

    if (
      description &&
      (description[locale] === '' ||
        description[locale].length > DESCRIPTION_LENGTH)
    ) {
      issues.push({
        field: 'description',
        locale,
        reason: description[locale] === '' ? 'missing' : 'too_long',
      })
    }

    return issues
  })
}
