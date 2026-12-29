import { describe, expect, it } from 'vitest'

import { DEFAULT_FEATURES, featuresOf } from '../questions/features.js'
import { generateWebUiSourceFiles } from './web-ui-sources.js'

function generate(
  locales: ('en' | 'pt-br' | 'es')[] = [
    'en',
    'pt-br',
  ],
  features = DEFAULT_FEATURES,
) {
  return generateWebUiSourceFiles({
    baseLocale: locales[0] ?? 'en',
    features,
    locales,
    project: 'acme',
    scope: '@acme',
  })
}

const SHELL = 'src/layouts/application-shell/application-shell.tsx'
const SHELL_TEST = 'src/layouts/application-shell/application-shell.test.tsx'

/**
 * STR-8, STR-10: the frame every product app sits in lives once, in
 * `packages/web-ui`; each app's layout composes it with what is its own.
 */
describe('the application shell of packages/web-ui', () => {
  it('ships the shell with its contract, its spec and its barrel, exported by the package', () => {
    const files = generate()

    expect(files[SHELL]).toContain(
      'export function ApplicationShell<TPath extends string>(',
    )
    expect(
      files['src/layouts/application-shell/application-shell.types.ts'],
    ).toContain(
      'export type ApplicationShellNavigation<TPath extends string> = {',
    )
    expect(files[SHELL_TEST]).toContain('@axe-clean')
    expect(files['src/index.ts']).toContain(
      "export * from '@/layouts/application-shell/index.js'",
    )
    expect(files['src/features/account/index.ts']).not.toContain(
      'user-organization-scope',
    )
  })

  it('offers a page to who holds one of its permissions, and says why at its address', () => {
    const shell = generate()[SHELL] ?? ''

    expect(shell).toContain('offeredSections(rail, can)')
    expect(shell).toContain('permissionsOfPage(pathname, pagePermissions)')
    expect(shell).not.toContain('disabledReason={reason')
  })

  // Roadmap 33 items 6, 8, 9, 10: the owner's shell.
  it('heads the rail with the project’s mark, the company and one fact of it, keeps the language out of a header with no border, and pads the page wide', () => {
    for (const locales of [
      [
        'en',
        'pt-br',
      ],
      [
        'en',
      ],
    ] as const) {
      const shell =
        generate([
          ...locales,
        ])[SHELL] ?? ''

      expect(shell).toContain('subtitle={fact}')
      expect(shell).toContain('`@$' + '{organization.slug}`')
      expect(shell).toContain('src={brand.assets.mark}')
      expect(shell).toContain("import { brand } from '@acme/brand'")
      expect(shell).toContain(
        'const name = organization ? organization.name : brand.name',
      )
      expect(shell).toContain('{name}\n          </Sidebar.Brand>')
      expect(shell).not.toMatch(/\bbrand(?:=|\s\?\?)/u)
      expect(shell).not.toContain('LocaleSwitcher')
      expect(shell).not.toMatch(/<Layout\.Header\s+bordered/u)
      expect(shell).toContain('padding="lg"')
      expect(shell).toContain('<PanelLeftIcon size={16} />')
      expect(shell).toContain('{switcher}')
    }
  })

  it('heads the rail with the product alone where there is no company', () => {
    const files = generate(
      [
        'en',
      ],
      featuresOf({
        tenancy: 'users',
      }),
    )

    expect(files[SHELL]).toContain('{brand.name}\n          </Sidebar.Brand>')

    for (const [path, source] of Object.entries(files)) {
      if (path.startsWith('src/layouts/application-shell/')) {
        expect(source, path).not.toMatch(/organization|company/iu)
      }
    }
  })

  it('is react-ui all the way down: no raw HTML, no class', () => {
    for (const source of [
      generate()[SHELL] ?? '',
    ]) {
      expect(source).not.toMatch(
        /className=|style=|<(div|span|p|main|section|header|nav|a|button|h[1-6])\b/u,
      )
    }
  })
})
