import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import type { GeneratedFiles } from '../../../workspace/fs.js'
import {
  LOCALE_NAMES,
  LOCALE_TAGS,
  type SupportedLocale,
} from '../../../workspace/locales.js'
import { marketOf } from '../../../workspace/market.js'
import type { Features } from '../questions/features.js'
import {
  denialCodesOf,
  historyMessages,
  type MessageTree,
  memberAccess,
  notFoundCodesOf,
  notificationMessages,
  productAppMessages,
  renderMessageTree,
  storageMessages,
} from './i18n.js'
import { contactTokensOf, templateSources } from './template-sources.js'
import { shippedPermissionKeysOf, shippedRoleKeysOf } from './web-iam-copy.js'
import { hasCompany } from './web-screens.js'
import { generateApplicationShellFiles } from './web-ui-shell.js'

// turystack-proof:pattern-data — this file emits a package's source as text.

export type WebUiSourcesContext = {
  features: Features
  baseLocale: SupportedLocale
  /** Where the product's people are, ISO alpha-2; Brazil when not said. */
  country?: string
  locales: readonly SupportedLocale[]
  /** The repository's name, as the product's copy says it. */
  project?: string
  scope: string
}

/**
 * The pieces of `packages/web-ui` ship as real source in `templates/web-ui`,
 * like the IAM screens in `templates/web`: components, their types and their
 * specs read — and diff — better as the files they become. Only the scope
 * and the base locale change between projects; what depends on the locales
 * (their names, the language type, the specs' messages, the barrels that
 * export the language switch) is written below.
 */
export const WEB_UI_TEMPLATE_DIRECTORY = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../../templates/web-ui',
)

/**
 * The `iam` codes that mean "you may not see this", beside the libraries'
 * own (`LIBRARY_DENIAL_CODES` of `@turystack/react-i18n`): a read refused
 * with one renders the denied surface instead of an error with a retry.
 */
export function iamDenialCodesOf(features?: Features): string[] {
  return denialCodesOf(features).filter((code) => code.startsWith('iam.'))
}

/** The folders that exist only where there is a language to switch to. */
const MULTILINGUAL_ONLY = [
  'src/features/application/components/application-locale-switcher/',
  'src/layouts/user-account-with-language/',
  'src/features/application/components/application-language-setting/',
  'src/features/account/hooks/use-user-profile-locale/',
]

function quote(text: string): string {
  return `'${text.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`
}

/** The languages of this repository: what the switch offers, and how each reads. */
function renderApplicationLocales(context: WebUiSourcesContext): string {
  const record = (table: Record<SupportedLocale, string>) =>
    `{\n${context.locales
      .map((locale) => {
        const isIdentifier = /^[a-z]+$/u.test(locale)

        return `  ${isIdentifier ? locale : quote(locale)}: ${quote(table[locale])},`
      })
      .join('\n')}\n}`

  return `/** The languages this repository ships, the base first, as the contract spells them. */
export const applicationLocales = [
${context.locales.map((locale) => `  ${quote(locale)},`).join('\n')}
] as const

export type ApplicationLocale = (typeof applicationLocales)[number]

export const applicationBaseLocale: ApplicationLocale = ${quote(context.baseLocale)}

/** Each language in its own words: a reader finds theirs whatever is on screen. */
export const applicationLocaleNames: Record<ApplicationLocale, string> = ${record(LOCALE_NAMES)}

export const applicationLocaleTags: Record<ApplicationLocale, string> = ${record(LOCALE_TAGS)}
`
}

/**
 * The messages the package's specs mount with: the base locale's library
 * messages, and the `app` and `iam` namespaces a product app ships — built
 * from the same copy the CLI writes into the apps.
 */
function renderTestMessages(context: WebUiSourcesContext): string {
  const tree = productAppMessages({
    audience: hasCompany(context.features) ? 'console' : 'backoffice',
    features: context.features,
    locale: context.baseLocale,
    multilingual: context.locales.length > 1,
  })

  const history = context.features.has('audit')
    ? `\n  audit: ${renderMessageTree(historyMessages(context.baseLocale, context.features), 1)},`
    : ''

  const notification = context.features.has('notice_preference')
    ? `\n  notification: ${renderMessageTree(notificationMessages(context.baseLocale, context.features), 1)},`
    : ''

  return `import {
  type LocaleCatalog,
  libraryErrorMessages,
} from '@turystack/react-i18n'

import {
  type ApplicationLocale,
  applicationBaseLocale,
  applicationLocales,
  applicationLocaleTags,
} from '@/support/application-locales/application-locales.constants.js'

export const messages = {
  ...libraryErrorMessages${memberAccess(context.baseLocale)},
  app: ${renderMessageTree(tree.app as MessageTree, 1)},
  iam: ${renderMessageTree(tree.iam as MessageTree, 1)},${history}${notification}
  storage: ${renderMessageTree(storageMessages(context.baseLocale), 1)},
} as const

export type TestMessages = typeof messages

/** Every language loads the base's words: the specs read keys, not translations. */
export const testCatalog: LocaleCatalog<ApplicationLocale, TestMessages> = {
  baseLocale: applicationBaseLocale,
  loadMessages: async () => messages,
  localeTags: applicationLocaleTags,
  locales: applicationLocales,
}
`
}

/** Re-exports, one per line, sorted: a barrel holds nothing else (STR-3). */
function barrel(modules: readonly string[]): string {
  return `${modules
    .map((module) => `export * from '@/${module}/index.js'`)
    .sort()
    .join('\n')}\n`
}

/**
 * The account's public surface: the pieces a page composes, the provider the
 * root mounts, and the hooks that follow the profile. Its `support/` stays
 * private.
 */
function renderAccountBarrel(
  multilingual: boolean,
  features: Features,
): string {
  const isUnproved = (contact: 'email' | 'phone') =>
    features.has(contact) && !features.has(`${contact}_proof`)
  const holdsUnprovedContact = isUnproved('email') || isUnproved('phone')

  return barrel([
    ...[
      'user-account',
      'user-account-deletion-card',
      'user-account-menu',
      'user-account-settings',
      ...(holdsUnprovedContact
        ? [
            'user-contact-setting',
          ]
        : []),
      ...(features.has('email_verification')
        ? [
            'user-contact-verification',
          ]
        : []),
      'user-details-card',
      ...(features.has('email_proof')
        ? [
            'user-email-setting',
          ]
        : []),
      'user-avatar-setting',
      'user-name-setting',
      ...(features.has('sign_in_password')
        ? [
            'user-password-setting',
          ]
        : []),
      'user-permissions-provider',
      ...(features.has('phone_proof')
        ? [
            'user-phone-setting',
          ]
        : []),
      'user-preferences-card',
      ...(features.has('sign_in_password')
        ? [
            'user-security-card',
          ]
        : []),
      'user-session-list',
      ...(features.has('sign_in_social')
        ? [
            'user-social-identities-card',
          ]
        : []),
      'user-time-zone-setting',
    ].map((name) => `features/account/components/${name}`),
    ...(multilingual
      ? [
          'features/account/hooks/use-user-profile-locale',
        ]
      : []),
    'features/account/hooks/use-user-avatar-file',
    'features/account/hooks/use-user-profile-time-zone',
  ])
}

/** The application's own: the root error and the language switch. */
function renderApplicationBarrel(multilingual: boolean): string {
  return barrel([
    ...(multilingual
      ? [
          'features/application/components/application-language-setting',
          'features/application/components/application-locale-switcher',
        ]
      : []),
    'features/application/components/application-root-error',
  ])
}

/** Whether a screen tells a shipped role by its key: to say its words, or to mark it in the platform's list. */
function namesShippedRoles(features: Features): boolean {
  return !features.has('localized_content') || hasCompany(features)
}

/**
 * The package's barrel: each subject's surface, the shell, the pure functions
 * and constants, and the types each app registers. `client/` is not here: it
 * is its own entry, `@<scope>/web-ui/client` — the one place that talks to
 * the API.
 */
function renderIndex(multilingual: boolean, features: Features): string {
  return `${barrel([
    'features/account',
    'features/application',
    // An action of the history, described and filtered: every app that shows one.
    ...(features.has('audit')
      ? [
          'features/history',
        ]
      : []),
    // A notice said in the reader's language, and where notices reach them.
    ...(features.has('notice_preference')
      ? [
          'features/notification',
        ]
      : []),
    // An invitation's status, worded: every app that manages a team.
    'features/invitation',
    // A role's permissions, picked and read back by group: every role editor.
    'features/permission',
    // A role's name and description in every language: every role editor.
    ...(features.has('content_inputs')
      ? [
          'features/role',
        ]
      : []),
    // A background read that fails keeps what was read: the profile of every shell.
    'hooks/use-kept-data-outcome',
    // The page changed under a frame that stays: every app's layout.
    'hooks/use-pathname-change',
    // Whether a link to a page exists: every link from one page to another.
    'hooks/use-page-offer',
    // Why an action is closed, naming the permission it asks: every guarded action.
    'hooks/use-permission-reason',
    // A shipped permission's title and description in the reader's language: the role editor.
    'hooks/use-permission-text',
    // The wait before "Resend code" frees up: one for every code-entry screen.
    'hooks/use-resend-countdown',
    // A shipped role's name in the reader's language: every screen that shows a role.
    ...(features.has('localized_content')
      ? []
      : [
          'hooks/use-role-text',
        ]),
    // The last column of every table with row actions: one for every list.
    'hooks/use-row-actions-column',
    'layouts/application-shell',
    // The account with its language field: it composes two subjects, so `layouts/`.
    ...(multilingual
      ? [
          'layouts/user-account-with-language',
        ]
      : []),
    'support/application-locales',
    'support/chosen-permissions',
    'support/design-page',
    'support/every-row',
    'support/iam-denial-codes',
    'support/not-found-codes',
    'support/initials-of',
    'support/list-search',
    // A read sent only with its permission: the refusal in its place.
    'support/permitted-outcome',
    'support/product-format',
    // What asks again by itself while it is on screen: the notices of every app.
    ...(features.has('notice_in_app')
      ? [
          'support/read-freshness',
        ]
      : []),
    'support/report-error',
    'support/shipped-permissions',
    ...(namesShippedRoles(features)
      ? [
          'support/shipped-roles',
        ]
      : []),
    // A read's failure: a primitive of more than one subject (the account's
    // sessions, every app's reads), so \`ui/\` rather than a subject.
    // The code dialog proves an address for any subject (the e-mail to
    // verify, the e-mail to move to): one piece, whatever asks for the code.
    'ui/application-code-verification',
    'ui/application-list',
    'ui/application-list-toolbar',
    // The container of every page, so a detail sits where its list does.
    'ui/application-page',
    'ui/application-page-header',
    // A section mounted, with its reads, only for who holds its permission.
    'ui/application-protected-section',
    'ui/application-read-failure',
    'ui/application-setting-row',
    // A phone as the API takes it: the account, and every form that asks one.
    ...(features.has('phone')
      ? [
          'ui/phone-number-input',
        ]
      : []),
  ])}export type * from '@/register.js'
`
}

/** Every file of `packages/web-ui/src`, with this project's tokens in place. */
export function generateWebUiSourceFiles(
  context: WebUiSourcesContext,
): GeneratedFiles {
  const multilingual = context.locales.length > 1
  const tokens: Record<string, string> = {
    ...contactTokensOf(context.features),
    __BASE_LOCALE__: context.baseLocale,
    __ROLE_APP__: hasCompany(context.features) ? 'console' : 'backoffice',
    __SCOPE__: context.scope,
  }
  const files: GeneratedFiles = Object.fromEntries(
    Object.entries(
      templateSources(WEB_UI_TEMPLATE_DIRECTORY, tokens, context.features),
    ).filter(
      ([name]) =>
        multilingual ||
        !MULTILINGUAL_ONLY.some((folder) => name.startsWith(folder)),
    ),
  )

  Object.assign(
    files,
    generateApplicationShellFiles(context.scope, context.features),
  )
  files['src/index.ts'] = renderIndex(multilingual, context.features)
  files['src/features/account/index.ts'] = renderAccountBarrel(
    multilingual,
    context.features,
  )
  files['src/features/application/index.ts'] =
    renderApplicationBarrel(multilingual)
  files['src/support/application-locales/index.ts'] =
    "export * from '@/support/application-locales/application-locales.constants.js'\n"
  files['src/support/application-locales/application-locales.constants.ts'] =
    renderApplicationLocales(context)
  files['src/support/iam-denial-codes/index.ts'] =
    "export * from '@/support/iam-denial-codes/iam-denial-codes.constants.js'\n"
  files['src/support/iam-denial-codes/iam-denial-codes.constants.ts'] = `/**
 * The \`iam\` codes that mean "you may not see this". \`useDataOutcomeConfig\`
 * of \`@turystack/react-i18n\` adds the libraries' own, so a read refused with
 * any of them renders the denied surface instead of an error with a retry.
 */
export const IAM_DENIAL_CODES = [
${iamDenialCodesOf(context.features)
  .map((code) => `  '${code}',`)
  .join('\n')}
] as const
`
  files['src/support/not-found-codes/index.ts'] =
    "export * from '@/support/not-found-codes/not-found-codes.constants.js'\n"
  files['src/support/not-found-codes/not-found-codes.constants.ts'] = `/**
 * The codes a read answers when its record is gone: the screen says so,
 * never as a failure to try again.
 */
export const NOT_FOUND_CODES = [
${notFoundCodesOf(context.features)
  .map((code) => `  '${code}',`)
  .join('\n')}
] as const
`
  const { country, currency } = marketOf(context.country)
  files['src/support/product-format/index.ts'] =
    "export * from '@/support/product-format/product-format.constants.js'\n"
  files['src/support/product-format/product-format.constants.ts'] = `/**
 * Where the product's people are: the calling code a phone field starts with
 * (\`defaultCountry={PRODUCT_FORMAT.country}\`) and the currency an amount
 * reads in. A person's language and time zone are their own.
 */
export const PRODUCT_FORMAT = {
  country: '${country}',
  currency: '${currency}',
} as const
`
  files['src/support/shipped-permissions/index.ts'] =
    "export * from '@/support/shipped-permissions/shipped-permissions.constants.js'\n"
  files['src/support/shipped-permissions/shipped-permissions.constants.ts'] =
    `/**
 * The keys of the permissions the product ships (\`PERMISSIONS\` of
 * \`domains/iam\`): each has its title and description under
 * \`iam.shippedPermissions.<audience>.<resource>.<action>\` of the ${hasCompany(context.features) ? 'console' : 'backoffice'}.
 */
export const SHIPPED_PERMISSION_KEYS = [
${shippedPermissionKeysOf(context.features)
  .map((key) => `  '${key}',`)
  .join('\n')}
] as const
`
  if (namesShippedRoles(context.features)) {
    files['src/support/shipped-roles/index.ts'] =
      "export * from '@/support/shipped-roles/shipped-roles.constants.js'\n"
    files['src/support/shipped-roles/shipped-roles.constants.ts'] = `${
      context.features.has('localized_content')
        ? '/** The keys of the roles the product ships (`SHIPPED_ROLE_SEEDS` of `domains/iam`). */'
        : `/**
 * The keys of the roles the product ships (\`SHIPPED_ROLE_SEEDS\` of \`domains/iam\`):
 * each has its words under \`iam.shippedRoles.<key>\` in every locale.
 */`
    }
export const SHIPPED_ROLE_KEYS = [
${shippedRoleKeysOf(context.features)
  .map((key) => `  '${key}',`)
  .join('\n')}
] as const
`
  }

  files['src/support/test/messages.ts'] = renderTestMessages(context)

  return files
}
