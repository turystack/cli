/**
 * The env names a generated project carries are spelled by the catalog in
 * `@turystack/nestjs-config/env`. The CLI does not load that package at
 * runtime — it would pull zod into every `turystack` run — so the one rule it
 * needs is repeated here, and `env-names.test.ts` holds it to the catalog's.
 */

/** The env var carrying one client application's origin: `back-office` → `BACK_OFFICE_ORIGIN`. */
export function originEnvName(audience: string): string {
  return `${audience.replaceAll('-', '_').toUpperCase()}_ORIGIN`
}

/** The catalog keys every generated API validates, spread into its config schema. */
export const API_ENV_NAMES = [
  'NODE_ENV',
  'STAGE',
  'PORT',
  'LOG_LEVEL',
  'DATABASE_URL',
  'ACCESS_SECRET',
  'AUTH_APP_URL',
  // Social sign-in: each provider is on only where its id is set.
  'GOOGLE_CLIENT_ID',
  'APPLE_CLIENT_ID',
  'MICROSOFT_CLIENT_ID',
  'MICROSOFT_TENANT_ID',
  'FACEBOOK_APP_ID',
  'FACEBOOK_APP_SECRET',
  // How long a SIGTERM waits for the requests in flight; defaults below ECS's.
  'SHUTDOWN_TIMEOUT_MILLISECONDS',
  // The test audience: closed without the key; tenants under the domain.
  'TEST_API_KEY',
  'TEST_EMAIL_DOMAIN',
  // The stage's test inbox bucket, written by the infra's email(); unset,
  // the mailbox is Floci's.
  'TEST_INBOX_BUCKET',
  // The bus: on a stage written by the infra's workers(), on a developer
  // machine Floci's. Required: unset, the API does not boot (no in-memory bus).
  'EVENT_BUS_NAME',
  // Local only: docker compose's Floci, the AWS emulator; unset on AWS.
  'AWS_ENDPOINT_URL',
  'AWS_REGION',
  'BUCKET_NAME',
  'CDN_BASE_URL',
] as const

/** What the worker sends WhatsApp with: local (default) or Meta's Cloud API. */
export const WORKERS_WHATSAPP_ENV_NAMES = [
  'WHATSAPP_DELIVERY',
  'WHATSAPP_PHONE_NUMBER_ID',
  'WHATSAPP_ACCESS_TOKEN',
] as const

/** The one-time password template approved in WhatsApp Manager. */
export const WORKERS_WHATSAPP_CODE_ENV_NAMES = [
  'WHATSAPP_OTP_TEMPLATE_NAME',
  'WHATSAPP_OTP_TEMPLATE_LANGUAGES',
] as const

/** The invitation template approved in WhatsApp Manager. */
export const WORKERS_WHATSAPP_INVITATION_ENV_NAMES = [
  'WHATSAPP_INVITATION_TEMPLATE_NAME',
  'WHATSAPP_INVITATION_TEMPLATE_LANGUAGES',
] as const

/** The WhatsApp template of the new sign-in notice. */
export const WORKERS_WHATSAPP_NOTICE_ENV_NAMES = [
  'WHATSAPP_NEW_SIGN_IN_TEMPLATE_LANGUAGES',
  'WHATSAPP_NEW_SIGN_IN_TEMPLATE_NAME',
] as const

/** The template that tells a customer of the account the team opened, approved in WhatsApp Manager. */
export const WORKERS_WHATSAPP_CUSTOMER_ACCOUNT_ENV_NAMES = [
  'WHATSAPP_CUSTOMER_ACCOUNT_TEMPLATE_NAME',
  'WHATSAPP_CUSTOMER_ACCOUNT_TEMPLATE_LANGUAGES',
] as const

/** Where the API and the workers publish what a person's app hears: written by the infra's realtime(). */
export const REALTIME_ENV_NAMES = [
  'REALTIME_EVENTS_ENDPOINT',
  'REALTIME_EVENTS_NAMESPACES',
  'REALTIME_EVENTS_REGION',
] as const

/** What the content translator reads: who translates, with which model, and that provider's key alone. */
export function translationEnvNames(
  provider: 'anthropic' | 'gemini' | 'openai',
): string[] {
  return [
    'TRANSLATION_PROVIDER',
    'TRANSLATION_MODEL',
    `${provider.toUpperCase()}_API_KEY`,
  ]
}
