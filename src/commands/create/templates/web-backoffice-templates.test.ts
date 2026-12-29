import { describe, expect, it } from 'vitest'

import { SUPPORTED_LOCALES } from '../../../workspace/locales.js'
import { DEFAULT_FEATURES } from '../questions/features.js'
import type { CopyTree } from './i18n.js'
import { generateWebTemplateFiles } from './web.js'
import { BACKOFFICE_COPY, iamScreensCopy } from './web-iam-copy.js'

/**
 * The backoffice's own screens, as `templates/web/backoffice` writes them:
 * no transport of its own, no screen component, props in their own files,
 * and every field with an example of what to type.
 */
const files = generateWebTemplateFiles({
  audience: 'backoffice',
  baseLocale: 'pt-br',
  features: DEFAULT_FEATURES,
  kind: 'audience',
  project: 'acme',
  scope: '@acme',
})

const backoffice = Object.fromEntries(
  Object.entries(files).filter(([path]) => {
    const prefixes = [
      'src/features/members/',
      'src/features/platform/',
      'src/features/roles/',
      'src/routes/_app/organizations',
      'src/routes/_app/customers',
      'src/routes/_app/team',
      'src/support/initials-of/',
    ]

    for (const prefix of prefixes) {
      const underPrefix = path.startsWith(prefix)

      if (underPrefix) {
        return true
      }
    }

    return path === 'src/support/test/fixtures/platform.ts'
  }),
)

const paths = Object.keys(backoffice)

function source(path: string): string {
  return backoffice[path] ?? ''
}

const components = paths.filter((path) => {
  const isFeature = path.startsWith('src/features/')

  if (!isFeature) {
    return false
  }

  const isComponentFile = path.endsWith('.tsx')

  if (!isComponentFile) {
    return false
  }

  const isTest = path.endsWith('.test.tsx')

  return !isTest
})

const routes = paths.filter((path) => {
  const isRoute = path.startsWith('src/routes/')

  if (!isRoute) {
    return false
  }

  const isTest = path.endsWith('.test.tsx')

  return !isTest
})

function leaf(tree: CopyTree, key: string): Record<string, string> {
  const value = tree[key]

  if (!value || typeof value !== 'object') {
    throw new Error(`no copy for ${key}`)
  }

  return value as Record<string, string>
}

describe('the backoffice templates', () => {
  it('ship its screens', () => {
    expect(paths).toEqual(
      expect.arrayContaining([
        'src/routes/_app/organizations/index.tsx',
        'src/routes/_app/organizations/$organizationId.tsx',
        'src/routes/_app/customers/index.tsx',
        'src/routes/_app/customers/$userId.tsx',
        'src/routes/_app/team/index.tsx',
        'src/routes/_app/team/$userId.tsx',
      ]),
    )
    expect(components.length).toBeGreaterThan(10)
  })

  it('manage the platform’s team over its memberships, with nothing of a role held by a person', () => {
    const team = Object.entries(files).filter(([path]) =>
      /^src\/(?:features\/(?:members|roles)|support\/(?:every-row|test\/fixtures\/team))/u.test(
        path,
      ),
    )
    const sources = team.map(([, contents]) => contents).join('\n')

    expect(team.length).toBeGreaterThan(20)
    expect(sources).toContain('membership_id')
    expect(sources).toContain("from '@/~sdk/membership/list-members'")
    expect(sources).not.toMatch(
      /user_role_id|~sdk\/user-role|'uro_|__MEMBER|audience: 'platform'/u,
    )
    expect(source('src/routes/_app/team/index.tsx')).toMatch(
      /<MemberTable[\s\S]*<InvitationDialog/u,
    )
  })

  it('say the words of a team, never those of a customer’s organization', () => {
    const { invitations, members } = iamScreensCopy(
      'audience',
      'backoffice',
      DEFAULT_FEATURES,
    )
    const words = JSON.stringify([
      invitations,
      members,
    ])

    expect(words).not.toMatch(/organiza|workspace|Configura/iu)
    expect(leaf(members as CopyTree, 'roleTooltip')['pt-br']).toContain(
      'Equipe › Papéis',
    )
  })

  /** Item 21: the SDK is the transport; nothing wraps it. */
  it('hold no src/api folder, and import nothing from one', () => {
    expect(paths.filter((path) => path.startsWith('src/api/'))).toEqual([])

    for (const path of paths) {
      expect(source(path), path).not.toMatch(/from '@\/api\//u)
    }
  })

  /** Item 18: a page is composed in its route, never a `*-screen` component. */
  it('hold no screen component under features', () => {
    expect(paths.filter((path) => /-screen(?:\/|\.)/u.test(path))).toEqual([])
  })

  /** ARC-DEL-1: a route reads the router and composes; copy and data live below. */
  it('keep every route to the router, with no hook, markup or copy of its own', () => {
    for (const path of routes) {
      const code = source(path)
      const hooks = [
        ...code.matchAll(/(?<![\w.$])(use[A-Z]\w*)\s*\(/gu),
      ].map((match) => match[1])

      expect(hooks, path).toEqual([])
      expect(code, path).not.toMatch(/<[a-z][a-z0-9]*[\s/>]/u)
      expect(code, path).not.toContain('useTranslations')
    }
  })

  /**
   * Roadmap 31, item 10: a page is proved by its E2E, at its route's path —
   * never by a test beside the route.
   */
  it("test each page by its E2E, at the route's path", () => {
    for (const path of routes) {
      const spec = path.replace(/([^/]+)\.tsx$/u, '-$1.test.tsx')

      expect(paths, path).not.toContain(spec)
    }
  })

  /** Item 15: props are declared in `{component}.types.ts`, never in the `.tsx`. */
  it('declare every prop type in the component types file', () => {
    for (const path of components) {
      expect(source(path), path).not.toMatch(/\btype \w+Props\b\s*=/u)

      const mentionsProps = /\w+Props\b/u.test(source(path))

      if (mentionsProps) {
        expect(paths, path).toContain(path.replace(/\.tsx$/u, '.types.ts'))
      }
    }
  })

  it('test each component beside it', () => {
    for (const path of components) {
      expect(paths, path).toContain(path.replace(/\.tsx$/u, '.test.tsx'))
    }
  })

  /**
   * A spec answers the API through `answerWith`, so the request goes through
   * the real client; a mocked SDK module would prove nothing of it.
   */
  it('answer the SDK over the real client, never by mocking its modules', () => {
    for (const path of paths.filter((path) => /\.test\.tsx?$/u.test(path))) {
      expect(source(path), path).not.toMatch(/vi\.mock\(\s*'@\/~sdk/u)
    }
  })

  // Roadmap 33 item 15: the search is always open, says what it searches, and has filters under it.
  it('gives every list the shared toolbar: a "Search by" placeholder from the copy, and at least one filter', () => {
    const toolbars = components.filter(
      (path) =>
        path.endsWith('-toolbar.tsx') &&
        // Two lists of one team: each names its words to the shared one.
        !source(path).includes('<MemberListToolbar'),
    )

    expect(toolbars.length).toBeGreaterThan(0)

    for (const path of toolbars) {
      const code = source(path)

      expect(code, path).toContain('<ApplicationListToolbar')
      expect(code, path).toContain("searchPlaceholder={t('searchPlaceholder')}")
      expect(code, path).toMatch(/<(?:Role)?FilterChip\b/u)
    }

    for (const area of [
      'organizations',
      'people',
      'roles',
    ]) {
      const copy = BACKOFFICE_COPY[area] as CopyTree
      const label = leaf(copy, 'search')
      const placeholder = leaf(copy, 'searchPlaceholder')

      for (const locale of SUPPORTED_LOCALES) {
        expect(placeholder[locale], `${area} ${locale}`).toMatch(
          /^(?:(?:Search by|Buscar por|Pesquise por|Rechercher par|Cerca per) |Nach .+ suchen$)/u,
        )
        expect(placeholder[locale]).not.toBe(label[locale])
      }
    }
  })

  it('explain the kind and the status of an organization beside their filters', () => {
    const toolbar = source(
      'src/features/platform/components/organizations-toolbar/organizations-toolbar.tsx',
    )
    const copy = BACKOFFICE_COPY.organizations as CopyTree

    expect(toolbar).toContain("tooltip={t('kindTooltip')}")
    expect(toolbar).toContain("tooltip={t('statusTooltip')}")

    for (const key of [
      'kindTooltip',
      'statusTooltip',
    ]) {
      const words = leaf(copy, key)

      expect(Object.keys(words).sort()).toEqual(
        [
          ...SUPPORTED_LOCALES,
        ].sort(),
      )
    }
  })

  /** Item 20: no abbreviated names in what the backoffice ships. */
  it('abbreviate no name', () => {
    for (const path of paths) {
      expect(source(path), path).not.toMatch(
        /\b(?:props|ctx|req|res|msg|cfg|opts|err)\b|\(e\)|\bconst e\b/u,
      )
    }
  })
})
