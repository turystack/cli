// turystack:file-if content_inputs
import type { ApplicationLocale } from '@/support/application-locales/application-locales.constants.js'

import type { RoleTextsDraft } from '@/features/role/support/role-texts/role-texts.types.js'

export type RoleTextsFieldsProps = {
  /** The language whose fields are open. */
  language: ApplicationLocale
  onChange: (texts: RoleTextsDraft) => void
  onLanguageChange: (language: ApplicationLocale) => void
  /** Says what is missing: on once the person tried to save. */
  showIssues?: boolean
  texts: RoleTextsDraft
}
