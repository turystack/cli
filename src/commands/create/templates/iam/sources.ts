import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import type { GeneratedFiles } from '../../../../workspace/fs.js'
import type { SupportedLocale } from '../../../../workspace/locales.js'
import type { Features } from '../../questions/features.js'
import { contactTokensOf, templateSources } from '../template-sources.js'
import { shippedRoleTextTokens } from '../web-iam-copy.js'

// turystack-proof:pattern-data — this file emits a package's source as text.

/**
 * The source of `domains/iam` ships as real files in `templates/iam`, like
 * the screens in `templates/web`: entities, use-cases, orchestrators and their
 * specs read — and diff — better as the files they become. Only the scope
 * changes between projects (`__SCOPE__`).
 */
export const IAM_TEMPLATE_DIRECTORY = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../../../templates/iam',
)

/**
 * What `create` lays over `templates/iam` when the project sends WhatsApp:
 * the sign-in code's authentication template
 * (`src/notifications/whatsapp/`), its topic with the channel, and the OTP
 * use-case that sends a code by WhatsApp when asked to.
 */
export const IAM_WHATSAPP_TEMPLATE_DIRECTORY = resolve(
  IAM_TEMPLATE_DIRECTORY,
  '../iam-whatsapp',
)

/**
 * What is another file when the company has no local: the ones whose logic, or
 * whose test, reads better written twice than full of conditions.
 */
export const IAM_ORGANIZATIONS_TEMPLATE_DIRECTORY = resolve(
  IAM_TEMPLATE_DIRECTORY,
  '../iam-organizations',
)

/** The same, when the data belongs to the person: a role per person, no company. */
export const IAM_USERS_TEMPLATE_DIRECTORY = resolve(
  IAM_TEMPLATE_DIRECTORY,
  '../iam-users',
)

function overlaysOf(features: Features): string[] {
  const overlays: string[] = []

  if (!features.has('company')) {
    overlays.push(IAM_USERS_TEMPLATE_DIRECTORY)
  } else if (!features.has('workspaces')) {
    overlays.push(IAM_ORGANIZATIONS_TEMPLATE_DIRECTORY)
  }

  if (features.has('phone_proof')) {
    overlays.push(IAM_WHATSAPP_TEMPLATE_DIRECTORY)
  }

  return overlays
}

/**
 * Every file of the domain's `src/`, by its path in the package, with the
 * project's scope. An overlay's files win over the base's.
 */
export function iamDomainSources(
  scope: string,
  features: Features,
  locales: readonly SupportedLocale[] = [],
): GeneratedFiles {
  const values = {
    ...contactTokensOf(features),
    ...shippedRoleTextTokens(features, locales),
    __SCOPE__: scope,
  }

  return Object.assign(
    {},
    ...[
      IAM_TEMPLATE_DIRECTORY,
      ...overlaysOf(features),
    ].map((directory) => templateSources(directory, values, features)),
  )
}
