import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import type { GeneratedFiles } from '../../../../workspace/fs.js'
import type { Features } from '../../questions/features.js'
import { templateSources } from '../template-sources.js'

/**
 * The API of the IAM model ships as real files in `templates/iam-api`: the
 * auth steps, each audience's controllers past the profile and the sign-out,
 * each with its route contract beside it and the E2E test of its resource's
 * life, the harness of the suite and the factories of the
 * test audience.
 */
export const IAM_API_TEMPLATE_DIRECTORY = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../../../templates/iam-api',
)

/** What is another file when the company has no local. */
export const IAM_API_ORGANIZATIONS_TEMPLATE_DIRECTORY = resolve(
  IAM_API_TEMPLATE_DIRECTORY,
  '../iam-api-organizations',
)

/** The same, when the data belongs to the person and there is no company. */
export const IAM_API_USERS_TEMPLATE_DIRECTORY = resolve(
  IAM_API_TEMPLATE_DIRECTORY,
  '../iam-api-users',
)

const ROUTE_CONTRACT = '.controller.contract.ts'

const AUDIENCE_FILE =
  /^(?:e2e|src\/controllers)\/([a-z][a-z0-9-]*)\/(?:iam|audit|notification)\//u

/** What the history adds: its reads, for the audiences that have a screen for it. */
const AUDIT_API_TEMPLATE_DIRECTORY = resolve(
  IAM_API_TEMPLATE_DIRECTORY,
  '../audit-api',
)

/** What the notices add: which routes of the library each audience serves, and their E2E. */
const NOTIFICATION_API_TEMPLATE_DIRECTORY = resolve(
  IAM_API_TEMPLATE_DIRECTORY,
  '../notification-api',
)

function directoriesOf(features: Features): string[] {
  return [
    ...iamDirectoriesOf(features),
    ...(features.has('audit')
      ? [
          AUDIT_API_TEMPLATE_DIRECTORY,
        ]
      : []),
    ...(features.has('notice_preference')
      ? [
          NOTIFICATION_API_TEMPLATE_DIRECTORY,
        ]
      : []),
  ]
}

function iamDirectoriesOf(features: Features): string[] {
  if (!features.has('company')) {
    return [
      IAM_API_TEMPLATE_DIRECTORY,
      IAM_API_USERS_TEMPLATE_DIRECTORY,
    ]
  }

  if (!features.has('workspaces')) {
    return [
      IAM_API_TEMPLATE_DIRECTORY,
      IAM_API_ORGANIZATIONS_TEMPLATE_DIRECTORY,
    ]
  }

  return [
    IAM_API_TEMPLATE_DIRECTORY,
  ]
}

function sourcesOf(
  features: Features,
  audiences: readonly string[],
  values: Readonly<Record<string, string>>,
): [
  string,
  string,
][] {
  const written: GeneratedFiles = Object.assign(
    {},
    ...directoriesOf(features).map((directory) =>
      templateSources(directory, values, features),
    ),
  )

  return Object.entries(written).filter(([file]) => {
    const audience = AUDIENCE_FILE.exec(file)?.[1]

    return (
      audience === undefined ||
      audience === 'auth' ||
      audiences.includes(audience)
    )
  })
}

/** Everything but the route contracts, which `contract.ts` completes. */
export function iamApiSources(
  features: Features,
  audiences: readonly string[],
  values: Readonly<Record<string, string>>,
): GeneratedFiles {
  return Object.fromEntries(
    sourcesOf(features, audiences, values).filter(
      ([file]) => !file.endsWith(ROUTE_CONTRACT),
    ),
  )
}

/** The routes of each controller; their shared declarations come from `contract.ts`. */
export function iamRouteContractSources(
  features: Features,
  audiences: readonly string[],
  values: Readonly<Record<string, string>>,
): GeneratedFiles {
  return Object.fromEntries(
    sourcesOf(features, audiences, values).filter(([file]) =>
      file.endsWith(ROUTE_CONTRACT),
    ),
  )
}
