import type { SupportedLocale } from '../../../workspace/locales.js'

/** Whether anything of the app opens to a person who is signed out. */
export type AppAccess = 'private' | 'public'

export type AppPlatform = 'both' | 'native' | 'web'

export type AppPeople = 'customer' | 'platform' | 'team'

export type AppDetail = {
  access: AppAccess
  people: AppPeople
  platform: AppPlatform
}

/** What a person answered, keyed by question. Only questions that apply hold a value. */
export type Answers = {
  app_details: Record<string, AppDetail>
  apps: string[]
  audit: 'no' | 'yes'
  base_locale: SupportedLocale
  cache_store: 'dynamodb' | 'redis'
  channels: string[]
  color: string
  contact: 'both' | 'email' | 'phone'
  content_inputs: 'no' | 'yes'
  content_translation: 'no' | 'yes'
  conversation_locale: SupportedLocale
  country: string
  customer_entry: 'both' | 'self' | 'team'
  domain: string
  email_code: 'before' | 'later' | 'none'
  email_provider: 'ses' | 'smtp'
  hosting: 'host' | 'managed' | 'serverless'
  idempotency_store: 'dynamodb' | 'redis'
  install: 'no' | 'yes'
  invite_channels: string[]
  invite_scope: 'organization' | 'workspaces'
  invite_send: 'both' | 'choose'
  locales: SupportedLocale[]
  lock_store: 'dynamodb' | 'redis'
  name: string
  organization_entry: 'invite' | 'self'
  other_apps: string[]
  other_contact: 'none' | 'optional'
  phone_code: 'before' | 'none'
  product: string
  recovery: 'both' | 'email' | 'phone'
  region: string
  search_store: 'opensearch' | 'postgres'
  sign_in: string[]
  skills: string[]
  stages: string[]
  tenancy: 'organizations' | 'users' | 'workspaces'
  translation_provider: 'anthropic' | 'gemini' | 'openai'
}

export type QuestionId = keyof Answers

export type GroupId =
  | 'content'
  | 'conversation'
  | 'hosting'
  | 'invitation'
  | 'notices'
  | 'people'
  | 'project'
  | 'sign_in'
  | 'storage'
  | 'tools'

/** Why an option cannot be picked, or why it is always on. */
export type ReasonId =
  | 'account_without_email'
  | 'account_without_phone'
  | 'needs_backoffice'
  | 'needs_email_code'
  | 'needs_native_app'
  | 'needs_phone_code'
  | 'no_company'
  | 'sends_email_codes'
  | 'sends_invitation'
  | 'sends_phone_codes'

export type ProblemId =
  | 'app_name'
  | 'apps_empty'
  | 'color'
  | 'country'
  | 'domain'
  | 'invite_empty'
  | 'locales_empty'
  | 'name'
  | 'recovery_impossible'
  | 'sign_in_empty'
  | 'sign_in_unreachable'
  | 'stage_name'

export type WarningId =
  | 'apple_with_social'
  | 'link_forwarded'
  | 'phone_after_social'
  | 'redis_cost'
  | 'serverless_unproven'
  | 'ses_sandbox'
  | 'stage_cost'
  | 'whatsapp_account'

export type Question = {
  id: QuestionId
  group: GroupId
  /** `apps` asks the platform and the people of each app that is not born with the CLI. */
  kind: 'apps' | 'many' | 'one' | 'text'
  options?: readonly string[]
  /** The person may type a value the list does not have. */
  typed?: boolean
  /** The value answered when nothing is typed or picked. */
  fallback: (view: AnswersView) => unknown
  applies?: (view: AnswersView) => boolean
  /** What it costs is the person's to say: a file that leaves it out is refused, never given the default. */
  required?: true
  blocked?: (view: AnswersView, option: string) => ReasonId | undefined
  /** An option the other answers already need: on, and never offered. */
  forced?: (view: AnswersView, option: string) => ReasonId | undefined
}

/** The answers so far, with the default standing in for each one not given yet. */
export type AnswersView = {
  get: <K extends QuestionId>(id: K) => Answers[K]
}
