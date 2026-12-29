import { describe, expect, it } from 'vitest'

import type { GeneratedFiles } from '../../../workspace/fs.js'
import { SUPPORTED_LOCALES } from '../../../workspace/locales.js'
import { DEFAULT_FEATURES, featuresOf } from '../questions/features.js'
import type { Copy, CopyTree } from './i18n.js'
import { generateWebFiles } from './web.js'
import { iamScreensCopy } from './web-iam-copy.js'
import { generateWebUiSourceFiles } from './web-ui-sources.js'

/**
 * The console's management pages as the CLI writes them: composed in the
 * route from the features' pieces, reading the SDK with no wrapper between,
 * and every field telling a person what to type before they get it wrong.
 */

const VARIANTS = (
  [
    'organizations',
    'workspaces',
  ] as const
).map((tenancy) => {
  const features = featuresOf({
    tenancy,
  })

  return {
    files: generateWebFiles({
      apiBaseUrl: 'http://localhost:3000',
      audience: 'console',
      baseLocale: 'pt-br',
      dependencies: {},
      devDependencies: {},
      domains: [],
      features,
      kind: 'audience',
      locales: [
        'pt-br',
        'en',
      ],
      name: 'console',
      project: 'acme',
      scope: '@acme',
    }),
    hasWorkspaces: features.has('workspaces'),
    tenancy,
  }
})

const SETTINGS = [
  'members',
  'roles',
] as const

const FEATURES = [
  'invitations',
  'members',
  'organization',
  'roles',
  'workspaces',
]

function featureSourcesOf(files: GeneratedFiles): [
  string,
  string,
][] {
  return Object.entries(files).filter(([path]) =>
    FEATURES.some((feature) => path.startsWith(`src/features/${feature}/`)),
  )
}

function isComponent(path: string): boolean {
  const isComponentFile = path.endsWith('.tsx')

  if (!isComponentFile) {
    return false
  }

  const isTest = path.endsWith('.test.tsx')

  if (isTest) {
    return false
  }

  return path.includes('/components/')
}

/** Each `<Input>`, `<Textarea>` and `<Select>` opening tag, attributes and all. */
function fieldsOf(source: string): string[] {
  const fields: string[] = []

  for (const start of source.matchAll(/<(?:Input|Textarea|Select)\b/gu)) {
    let depth = 0
    let end = start.index

    while (end < source.length) {
      const character = source[end]

      if (character === '{') {
        depth += 1
      } else if (character === '}') {
        depth -= 1
      } else if (character === '>' && depth === 0) {
        break
      }

      end += 1
    }

    fields.push(source.slice(start.index, end + 1))
  }

  return fields
}

describe.each(VARIANTS)(
  'the console app of a project of $tenancy',
  ({ files, hasWorkspaces }) => {
    const featureSources = () => featureSourcesOf(files)

    it('has no API folder: the screens read the SDK directly', () => {
      expect(
        Object.keys(files).filter((path) => path.startsWith('src/api/')),
      ).toEqual([])

      for (const [path, source] of featureSources()) {
        expect(source, path).not.toMatch(/from '@\/api\//u)
      }
    })

    it('has no screen component: each page is composed in its route', () => {
      expect(
        Object.keys(files).filter((path) => /-screen\//u.test(path)),
      ).toEqual([])

      for (const page of SETTINGS) {
        const route = files[`src/routes/_app/settings/${page}.tsx`] ?? ''

        expect(route, page).toMatch(/<ApplicationPage>/u)
        expect(route, page).not.toMatch(/\buse(?:Query|State|Translations)\(/u)
        expect(route, page).not.toMatch(/Screen\b/u)
      }
    })

    it('proves each composed page by its E2E, never by a test beside its route', () => {
      for (const page of SETTINGS) {
        expect(
          files[`src/routes/_app/settings/-${page}.test.tsx`],
          page,
        ).toBeUndefined()
        expect(files[`e2e/settings/${page}.e2e.test.ts`], page).toBeDefined()
      }
    })

    it('keeps what opens over a list in the address, never in component state', () => {
      expect(files['src/routes/_app/settings/roles.tsx']).toContain('NEW_ROLE')
      expect(files['src/routes/_app/settings/members.tsx']).toContain(
        'NEW_INVITATION',
      )
      // Roadmap 33 item 11: the pending invitations are a tab of the members, in the address.
      expect(files['src/routes/_app/settings/members.tsx']).toContain(
        'tab={search.tab}',
      )
      expect(files['src/routes/_app/settings/invitations.tsx']).toBeUndefined()
      expect(files['src/routes/_app/settings/organization.tsx']).toBeUndefined()
      expect(files['src/routes/_app/settings/workspaces.tsx']).toBeUndefined()

      for (const [path, source] of featureSources()) {
        expect(source, path).not.toMatch(
          /const (?:creating|inviting) = useDisclosure/u,
        )
      }
    })

    it('declares every component prop in its .types.ts', () => {
      for (const [path, source] of featureSources()) {
        const component = isComponent(path)

        if (!component) {
          continue
        }

        expect(source, path).not.toMatch(/^(?:export )?type \w+Props\b/mu)
      }
    })

    it('validates every form with the schema the SDK generated, never one written by hand', () => {
      const forms = featureSources().filter(([path]) => {
        const component = isComponent(path)

        if (!component) {
          return false
        }

        return path.endsWith('-form.tsx')
      })

      expect(forms.map(([path]) => path).sort()).toEqual([
        'src/features/members/components/invitation-form/invitation-form.tsx',
        'src/features/organization/components/organization-create-form/organization-create-form.tsx',
        'src/features/organization/components/organization-form/organization-form.tsx',
        'src/features/roles/components/role-form/role-form.tsx',
        ...(hasWorkspaces
          ? [
              'src/features/workspaces/components/workspace-form/workspace-form.tsx',
            ]
          : []),
      ])

      for (const [path, source] of forms) {
        expect(source, path).toMatch(/from '@\/~sdk\/[\w-]+\/[\w-]+\.schema'/u)
        expect(source, path).not.toContain('z.object(')
        expect(source, path).not.toContain('@turystack/fields')
      }
    })

    it('gives every text field and every select an example of what goes in it', () => {
      for (const [path, source] of featureSources()) {
        const component = isComponent(path)

        if (!component) {
          continue
        }

        for (const field of fieldsOf(source)) {
          expect(field, path).toMatch(/\bplaceholder=/u)
        }
      }
    })

    it('explains each concept of the product beside the field that sets it', () => {
      const concepts: [
        string,
        string,
      ][] = [
        [
          'src/features/roles/components/role-form/role-form.tsx',
          "tooltip={t('permissionsTooltip')}",
        ],
        [
          'src/features/organization/components/organization-form/organization-form.tsx',
          "tooltip={t('slugTooltip')}",
        ],
        ...(hasWorkspaces
          ? ([
              [
                'src/features/organization/components/organization-form/organization-form.tsx',
                "tooltip={t('workspaceModeTooltip')}",
              ],
            ] satisfies [
              string,
              string,
            ][])
          : []),
        [
          'src/features/members/components/invitation-form/invitation-form.tsx',
          "tooltip={t('roleTooltip')}",
        ],
        [
          'src/features/members/components/invitation-form/invitation-form.tsx',
          "tooltip={t('contactTooltip')}",
        ],
        [
          'src/features/members/components/membership-sheet/membership-sheet.tsx',
          "tooltip={t('roleTooltip')}",
        ],
      ]

      for (const [path, tooltip] of concepts) {
        expect(files[path], path).toContain(tooltip)
      }
    })

    it('reads the list pieces and the initials from the shared ui package', () => {
      expect(
        Object.keys(files).filter((path) =>
          /^src\/support\/(?:list-search|initials-of)\//u.test(path),
        ),
      ).toEqual([])
      expect(
        files[
          'src/features/members/components/membership-table/membership-table.tsx'
        ],
      ).toMatch(/initialsOf,[\s\S]*\} from '@acme\/web-ui'/u)
    })
  },
)

describe('the shared web-ui pieces of the lists', () => {
  const files = generateWebUiSourceFiles({
    baseLocale: 'en',
    features: DEFAULT_FEATURES,
    locales: [
      'en',
    ],
    scope: '@acme',
  })

  it('ship in support/ with their specs, exported by the package', () => {
    expect(
      Object.keys(files)
        .filter((path) =>
          /^src\/support\/(?:initials-of|list-search)\//u.test(path),
        )
        .sort(),
    ).toEqual([
      'src/support/initials-of/index.ts',
      'src/support/initials-of/initials-of.test.ts',
      'src/support/initials-of/initials-of.ts',
      'src/support/list-search/index.ts',
      'src/support/list-search/list-search.test.ts',
      'src/support/list-search/list-search.ts',
    ])
    expect(files['src/index.ts']).toContain(
      "export * from '@/support/initials-of/index.js'",
    )
    expect(files['src/index.ts']).toContain(
      "export * from '@/support/list-search/index.js'",
    )
  })
})

describe('the words of the console fields', () => {
  const copy = iamScreensCopy('audience', 'console')

  function entry(path: string): Copy {
    const found = path
      .split('.')
      .reduce<CopyTree | Copy | undefined>(
        (node, key) =>
          node && typeof node === 'object' && key in node
            ? (node as CopyTree)[key]
            : undefined,
        copy,
      )

    return found as Copy
  }

  it.each([
    'members.roleTooltip',
    'invitations.contactHint',
    'invitations.contactTooltip',
    'invitations.roleTooltip',
    'invitations.workspacePlaceholder',
    'invitations.workspaceTooltip',
    'roles.descriptionHint',
    'roles.descriptionPlaceholder',
    'roles.nameHint',
    'roles.namePlaceholder',
    'roles.nameTooltip',
    'roles.permissionsTooltip',
    'workspaces.nameHint',
    'workspaces.namePlaceholder',
    'workspaces.nameTooltip',
    'organization.namePlaceholder',
    'organization.slugPlaceholder',
    'organization.slugTooltip',
    'organization.workspaceModeTooltip',
  ])('%s is written in every locale', (path) => {
    const words = entry(path)

    for (const locale of SUPPORTED_LOCALES) {
      expect(words[locale], locale).toBeTruthy()
    }
  })

  it('never repeats the label as the placeholder', () => {
    for (const [field, placeholder] of [
      [
        'roles.name',
        'roles.namePlaceholder',
      ],
      [
        'workspaces.name',
        'workspaces.namePlaceholder',
      ],
      [
        'organization.name',
        'organization.namePlaceholder',
      ],
      [
        'organization.slug',
        'organization.slugPlaceholder',
      ],
      [
        'invitations.email',
        'invitations.emailPlaceholder',
      ],
    ] as const) {
      for (const locale of SUPPORTED_LOCALES) {
        expect(entry(placeholder)[locale], locale).not.toBe(
          entry(field)[locale],
        )
      }
    }
  })
})
