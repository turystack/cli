// turystack:file-if content_inputs
import type { ApplicationLocale } from '@/support/application-locales/application-locales.constants.js'

export type LanguageTexts = Record<ApplicationLocale, string>

/** A role's words as the API takes and answers them. */
export type RoleTexts = {
  description: LanguageTexts | null
  name: LanguageTexts
}

/** The same words while a form is open: a description nobody wrote is blank in every language. */
export type RoleTextsDraft = {
  description: LanguageTexts
  name: LanguageTexts
}

export type RoleTextsIssueReason = 'missing' | 'too_long'

export type RoleTextsIssue = {
  field: keyof RoleTextsDraft
  locale: ApplicationLocale
  reason: RoleTextsIssueReason
}
