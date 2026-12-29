import type {
  AppAccess,
  AppPeople,
  AppPlatform,
  GroupId,
  ProblemId,
  QuestionId,
  ReasonId,
  WarningId,
} from '../types.js'

export type OptionCopy = {
  hint?: string
  label: string
}

export type QuestionCopy = {
  /** What the answer changes in the repository. */
  about: string
  ask: string
  /** Only the options whose name is not the value itself. */
  options?: Record<string, OptionCopy>
  /** Asked when the person picks to type a value. */
  typed?: string
}

export type CreateCopy = {
  accounts: string
  active: string
  alwaysOn: string
  appAccess: Record<AppAccess, string>
  appAccessAbout: string
  appAccessAsk: string
  appPeople: Record<AppPeople, string>
  appPeopleAsk: string
  appPlatform: Record<AppPlatform, string>
  appPlatformAsk: string
  cancelled: string
  confirm: string
  groups: Record<GroupId, string>
  inactive: string
  /** How the keys work, said once in the language picked. */
  intro: string
  none: string
  notBuilt: string
  problems: Record<ProblemId, string>
  questions: Record<QuestionId, QuestionCopy>
  reasons: Record<ReasonId, string>
  recommended: string
  summary: string
  /** The short name of each answer in the summary. */
  summaryLabels: Partial<Record<QuestionId, string>>
  typeOther: string
  warnings: Record<WarningId, string>
  warningsTitle: string
}
