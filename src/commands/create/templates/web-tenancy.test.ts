import { describe, expect, it } from 'vitest'

import type { GeneratedFiles } from '../../../workspace/fs.js'
import { SUPPORTED_LOCALES } from '../../../workspace/locales.js'
import { type Features, featuresOf } from '../questions/features.js'
import { iamDomainSources } from './iam/sources.js'
import { generateWebFiles } from './web.js'
import { copyFor } from './web-copy-conditions.js'
import {
  SHIPPED_PERMISSIONS_COPY,
  SHIPPED_ROLES_COPY,
  shippedPermissionKeysOf,
} from './web-iam-copy.js'
import { generateWebUiSourceFiles } from './web-ui-sources.js'

/**
 * The fronts of a project whose companies have workspaces, of one whose
 * companies have none, and of one with people only: each carries nothing of
 * what it does not have.
 */

const ORGANIZATIONS = featuresOf({
  tenancy: 'organizations',
})
const WORKSPACES = featuresOf({
  tenancy: 'workspaces',
})
const PEOPLE = featuresOf({
  tenancy: 'users',
})
const INVITES_TO_WORKSPACE = featuresOf({
  invite_scope: 'workspaces',
  tenancy: 'workspaces',
})

/** How each language says a workspace, in any sentence of the screens. */
const WORKSPACE_WORDS =
  /workspace(?!:\*)|arbeitsbereich|espacios? de trabajo|(?:tu|un|el|ese) espacio\b|espaces? de travail|spazi(?:o)? di lavoro|espaços?\b/iu

/** How each language says an organization, in any sentence of the screens. */
const ORGANIZATION_WORDS =
  /organi[sz]ation|organisation|organiza(?:ção|ções|ción|ciones)|organizzazion/iu

/** The app of the companies, which a project of people does not have. */
const CONSOLE_WORDS = /['"`/]console\b(?!, 'error')|\bconsole:/u

function app(name: string, features: Features): GeneratedFiles {
  return generateWebFiles({
    apiBaseUrl: 'http://localhost:3000',
    audience: name,
    baseLocale: 'en',
    dependencies: {},
    devDependencies: {},
    domains: [],
    features,
    kind: name === 'auth' ? 'auth' : 'audience',
    locales: SUPPORTED_LOCALES,
    name,
    project: 'acme',
    scope: '@acme',
  })
}

function frontsOf(features: Features): Record<string, GeneratedFiles> {
  return {
    'apps/auth': app('auth', features),
    'apps/backoffice': app('backoffice', features),
    ...(features.has('company')
      ? {
          'apps/console': app('console', features),
        }
      : {}),
    'packages/web-ui': generateWebUiSourceFiles({
      baseLocale: 'en',
      features,
      locales: SUPPORTED_LOCALES,
      scope: '@acme',
    }),
  }
}

const fronts = {
  inviting: frontsOf(INVITES_TO_WORKSPACE),
  organizations: frontsOf(ORGANIZATIONS),
  people: frontsOf(PEOPLE),
  workspaces: frontsOf(WORKSPACES),
}

/**
 * A "workspace package" is one of the repository's, in the comments of the
 * tooling; `workspace_id: null` is a notice's, as the notifications library
 * answers one.
 */
function linesAbout(files: GeneratedFiles, words: RegExp): string[] {
  return Object.entries(files).flatMap(([path, source]) =>
    source
      .split('\n')
      .filter(
        (line) =>
          words.test(line) &&
          !/a workspace package|^\s*workspace_id: null,$/u.test(line),
      )
      .map((line) => `${path}: ${line.trim()}`),
  )
}

describe('a project whose companies have no workspaces', () => {
  it.each([
    'apps/auth',
    'apps/backoffice',
    'apps/console',
    'packages/web-ui',
  ])('never says one in %s, in code or in any language', (root) => {
    const files = fronts.organizations[root] ?? {}

    expect(
      Object.keys(files).filter((path) => /workspace/u.test(path)),
    ).toEqual([])
    expect(linesAbout(files, WORKSPACE_WORDS)).toEqual([])
  })

  it('invalidates nothing of a tag its document does not have', () => {
    expect(
      fronts.organizations['apps/console']?.['react-query-sdk.config.ts'],
    ).toContain('Organization: [')
  })

  it('closes an action by the permission alone: there is no session inside a part of the organization', () => {
    const files = fronts.organizations['apps/console'] ?? {}

    expect(
      Object.entries(files)
        .filter(([, source]) => source.includes('useOrganizationProtected'))
        .map(([path]) => path),
    ).toEqual([])
    expect(
      files['src/features/members/components/invite-action/invite-action.tsx'],
    ).toContain('const invite = usePermissionReason([')
  })
})

describe('a project with people only', () => {
  it.each([
    'apps/auth',
    'apps/backoffice',
    'packages/web-ui',
  ])('never says an organization, a workspace or the console in %s', (root) => {
    const files = fronts.people[root] ?? {}

    expect(Object.keys(files).length).toBeGreaterThan(0)
    expect(
      Object.keys(files).filter((path) =>
        /workspace|organization|console/u.test(path),
      ),
    ).toEqual([])
    expect(linesAbout(files, WORKSPACE_WORDS)).toEqual([])
    // Microsoft's own name for the accounts of a company, in its sign-in address.
    expect(
      linesAbout(files, ORGANIZATION_WORDS).filter(
        (line) =>
          !/microsoftonline|tenantId|organization_id: null,$/u.test(line),
      ),
    ).toEqual([])
    expect(linesAbout(files, CONSOLE_WORDS)).toEqual([])
  })

  it('gives the backoffice the people, the team and the roles', () => {
    const files = fronts.people['apps/backoffice'] ?? {}

    expect(
      Object.keys(files).filter((path) => path.startsWith('src/routes/_app/')),
    ).toEqual(
      expect.arrayContaining([
        'src/routes/_app/roles.tsx',
        'src/routes/_app/team.tsx',
        'src/routes/_app/users/$userId.tsx',
        'src/routes/_app/users/index.tsx',
      ]),
    )
  })

  it('says a role the product ships in every language, the customer’s included', () => {
    expect(Object.keys(copyFor(SHIPPED_ROLES_COPY, PEOPLE)).toSorted()).toEqual(
      [
        'customer',
        'operator',
      ],
    )
  })

  it('signs up, and accepts an invitation, with no organization to choose', () => {
    const files = fronts.people['apps/auth'] ?? {}

    expect(files['react-query-sdk.config.ts']).not.toContain('Organization')
    expect(files['src/routes/_auth/organization.tsx']).toBeUndefined()
  })
})

describe('a project whose companies have workspaces', () => {
  it('keeps their screens and their column', () => {
    const files = fronts.workspaces['apps/console'] ?? {}

    for (const [path, piece] of [
      [
        'react-query-sdk.config.ts',
        'Workspace: [',
      ],
      [
        'src/features/members/components/membership-table/membership-table.tsx',
        "key: 'scope'",
      ],
      [
        'src/features/organization/components/organization-switcher/organization-switcher.tsx',
        'labels.workspaces',
      ],
      [
        'src/features/organization/hooks/use-organization-management/use-organization-management.tsx',
        '<WorkspaceManagement',
      ],
      [
        'src/hooks/use-organization-protected/use-organization-protected.ts',
        "t('wholeRequired')",
      ],
      [
        'src/support/test/fixtures/profile.ts',
        "workspace_mode: 'single'",
      ],
    ] as const) {
      expect(files[path], path).toContain(piece)
    }
  })

  it('asks for a workspace in the invitation only where the project chose so', () => {
    const form =
      'src/features/members/components/invitation-form/invitation-form.tsx'
    const words = 'src/i18n/en/iam/index.ts'

    expect(fronts.inviting['apps/console']?.[form]).toContain(
      'name="workspace_id"',
    )
    expect(fronts.inviting['apps/console']?.[words]).toContain('workspaceHint')
    expect(fronts.workspaces['apps/console']?.[form]).not.toContain('workspace')
    expect(fronts.workspaces['apps/console']?.[words]).not.toContain(
      'workspaceHint',
    )
  })
})

describe.each([
  [
    'organizations',
    ORGANIZATIONS,
  ],
  [
    'workspaces',
    WORKSPACES,
  ],
  [
    'inviting',
    INVITES_TO_WORKSPACE,
  ],
  [
    'people',
    PEOPLE,
  ],
] as const)('the fronts of a project (%s)', (tenancy, features) => {
  const domain = iamDomainSources('@acme', features)

  it('import only what is there: no import of a file this project does not get', () => {
    const missing = Object.entries(fronts[tenancy]).flatMap(([root, files]) =>
      Object.entries(files).flatMap(([path, source]) =>
        [
          ...source.matchAll(/from '@\/([^'~][^']*)'/gu),
        ]
          .map((match) => (match[1] ?? '').replace(/\.js$/u, ''))
          // Written by the router, on the machine of the project.
          .filter((module) => module !== 'routeTree.gen')
          .filter(
            (module) =>
              ![
                '.ts',
                '.tsx',
                '/index.ts',
                '.d.ts',
              ].some((ending) => `src/${module}${ending}` in files),
          )
          .map((module) => `${root}/${path}: @/${module}`),
      ),
    )

    expect(missing).toEqual([])
  })

  it('word the permissions its domain ships, and no other, as the domain stores them', () => {
    const seed = domain['src/entities/permission/permission.constants.ts'] ?? ''
    const stored = [
      ...seed
        .slice(seed.indexOf('export const PERMISSIONS'))
        .matchAll(
          /description:\s*'([^']+)',\s*group:\s*'\w+',\s*key:\s*PERMISSION\.(\w+)\.(\w+)\.(\w+),/gu,
        ),
    ].map(
      ([, description, audience, resource, action]) =>
        [
          `${audience}:${resource}.${action}`,
          description,
        ] as const,
    )
    const said = copyFor(
      SHIPPED_PERMISSIONS_COPY,
      features,
    ) as unknown as Record<
      string,
      {
        description: {
          en: string
        }
      }
    >

    expect(stored.length).toBeGreaterThan(0)
    expect(shippedPermissionKeysOf(features).toSorted()).toEqual(
      stored.map(([key]) => key).toSorted(),
    )
    expect(
      stored.filter(
        ([key, description]) => said[key]?.description.en !== description,
      ),
    ).toEqual([])
  })

  it('say each shipped role as its seed describes it', () => {
    const seed = domain['src/support/iam.seed.data.ts'] ?? ''
    const said = copyFor(SHIPPED_ROLES_COPY, features) as unknown as Record<
      string,
      {
        description: {
          en: string
        }
      }
    >

    for (const [key, words] of Object.entries(said)) {
      expect(seed, key).toContain(`'${words.description.en}'`)
    }
  })

  it('leave no mark of the template behind', () => {
    for (const files of Object.values(fronts[tenancy])) {
      expect(linesAbout(files, /turystack:(?:file-if|if|else|end)\b/u)).toEqual(
        [],
      )
    }
  })
})
