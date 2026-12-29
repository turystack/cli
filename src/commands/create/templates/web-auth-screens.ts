import type { GeneratedFiles } from '../../../workspace/fs.js'
import type { ScreenContext } from './web-screens.js'

// turystack-proof:pattern-data — this file emits an app's screens as source text.

/**
 * The auth application's layout — the showcase's auth shell: the product's
 * mark and name in the top-left corner, one thing in the middle (the form, in
 * the narrow column a form needs, beside the brand panel from `lg` for a
 * client that chose `split`), and a footer with the language — where there
 * is more than one — and the copyright. No navigation: the form is the only
 * thing to do.
 * The forms, their routes and the helpers they share are real source in
 * `templates/web/auth`.
 */
function renderAuthLayoutTest(
  context: ScreenContext,
  multilingual: boolean,
): string {
  const { baseLocale, scope } = context

  return `import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import messages from '@/i18n/${baseLocale}/index'
import { renderWithProviders } from '@turystack/react-testing'

import { brand } from '${scope}/brand'

import { AuthLayout, signInLayoutOf } from './auth-layout'

vi.mock('${scope}/oauth-clients', () => ({
  getClient: (id: string) =>
    ({
      internal: {
        callbackPath: '/callback',
        scopes: [],
        signInLayout: 'centered',
      },
      product: {
        callbackPath: '/callback',
        scopes: [],
        signInLayout: 'split',
      },
    })[id],
}))

function mount(clientId: string) {
  return renderWithProviders(
    <AuthLayout clientId={clientId}>
      <span>the form</span>
    </AuthLayout>,
  )
}

describe('signInLayoutOf', () => {
  it('answers the layout the client registered, and centred for an unknown one', () => {
    expect(signInLayoutOf('product')).toBe('split')
    expect(signInLayoutOf('internal')).toBe('centered')
    expect(signInLayoutOf('unknown')).toBe('centered')
  })
})

describe('the auth layout', () => {
  it('puts the form beside the brand panel for a client that chose split', () => {
    mount('product')

    expect(screen.getByText('the form')).toBeDefined()
    expect(screen.getByText(messages.app.brand.welcome)).toBeDefined()
  })

  it('adds nothing to press or fill in outside the header and the footer: the brand panel is the welcome and the tagline', () => {
    mount('product')

    const header = screen.getByRole('banner')
    const footer = screen.getByRole('contentinfo')

    expect(screen.getByText(messages.app.brand.tagline)).toBeDefined()

    for (const role of [
      'button',
      'link',
      'textbox',
      'combobox',
    ] as const) {
      expect(screen.queryAllByRole(role)).toHaveLength(
        within(header).queryAllByRole(role).length +
          within(footer).queryAllByRole(role).length,
      )
    }
  })

  it('puts the form alone in the middle for a client that chose centred', () => {
    mount('internal')

    expect(screen.getByText('the form')).toBeDefined()
    expect(screen.queryByText(messages.app.brand.welcome)).toBeNull()
  })

  it('names the brand in the header, and keeps ${multilingual ? 'the language and ' : ''}the copyright in the footer', () => {
    mount('product')

    const header = screen.getByRole('banner')
    const footer = screen.getByRole('contentinfo')

    expect(within(header).getByText(brand.name)).toBeDefined()
    expect(
      within(footer).getByText(new RegExp(brand.name, 'u')),
    ).toBeDefined()
${
  multilingual
    ? `    expect(
      within(footer).getByRole('combobox', {
        name: messages.app.locale.label,
      }),
    ).toBeDefined()
`
    : ''
}  })

  it('puts the form alone in the middle for a client it does not know', () => {
    mount('')

    expect(screen.getByText('the form')).toBeDefined()
    expect(screen.queryByText(messages.app.brand.welcome)).toBeNull()
  })

  it('has no accessibility violations in the split layout @axe-clean', async () => {
    const { container } = mount('product')

    expect(await axe(container)).toHaveNoViolations()
  })
})
`
}

function renderAuthLayout(scope: string, multilingual: boolean): string {
  const locale = multilingual
    ? `import { ApplicationLocaleSwitcher } from '${scope}/web-ui'
import { useLocaleSwitch } from '@turystack/react-i18n'
`
    : ''

  return `import { useTranslations } from 'use-intl'

import {
  Flex,
  Image,
  Layout,
  Typography,
} from '@turystack/react-ui'

import { brand } from '${scope}/brand'
import { getClient, type SignInLayout } from '${scope}/oauth-clients'
${locale}
import type {
  AuthFrameProps,
  AuthLayoutProps,
} from '@/layouts/auth-layout/auth-layout.types'

/** The client's own choice, from the registry both sides read; an unknown one is centred. */
export function signInLayoutOf(clientId: string): SignInLayout {
  return getClient(clientId)?.signInLayout ?? 'centered'
}

/**
 * The page around every auth form: the product's mark and name in the
 * top-left corner; the form in the narrow column a form needs, alone in the
 * middle (\`centered\`) or, from \`lg\`, beside a brand panel painted with
 * the theme's gradient that is the page's right side, the whole height of
 * the screen, with the header and the footer over the form's column only
 * (\`split\`; below \`lg\` the panel is gone and the column stands alone);
 * and a footer with ${multilingual ? 'the language a visitor reads the page in and ' : ''}the copyright.
 */
function AuthFrame({ arrangement, children }: AuthFrameProps) {
  const t = useTranslations('app')
${multilingual ? '  const { switchLocale } = useLocaleSwitch()\n' : ''}  const brandPanel = (
    <Layout.Content
      bg="gradient"
      maxWidth="sm"
      span={2}
    >
      <Flex
        align="center"
        direction="column"
        gap="md"
      >
        <Typography
          align="center"
          component="p"
          size="xl"
          weight="bold"
        >
          {t('brand.welcome')}
        </Typography>
        <Typography
          align="center"
          component="p"
          size="sm"
          variant="muted"
        >
          {t('brand.tagline')}
        </Typography>
      </Flex>
    </Layout.Content>
  )

  return (
    <Layout
      aside={arrangement === 'split' ? brandPanel : undefined}
      asideFrom="lg"
      columnSpan={3}
      variant="centered"
    >
      <Layout.Header
        leftSection={
          <Flex
            align="center"
            gap="sm"
          >
            <Image
              alt=""
              loading="eager"
              ratio="square"
              rounded="none"
              src={brand.assets.mark}
              width="auto"
            />
            <Typography
              component="span"
              noWrap
              weight="semibold"
            >
              {brand.name}
            </Typography>
          </Flex>
        }
        padding="lg"
        size="lg"
      />
      <Layout.Main>
        <Layout.Content
          maxWidth="xs"
          paddingVertical="sm"
        >
          <Flex
            align="stretch"
            direction="column"
            gap="md"
          >
            {children}
          </Flex>
        </Layout.Content>
      </Layout.Main>
      <Layout.Footer
        padding="lg"
        size="lg"
      >
        <Flex
          align="center"
          block
          gap="md"
          justify="${multilingual ? 'between' : 'end'}"
        >
${
  multilingual
    ? `          <ApplicationLocaleSwitcher
            onChange={switchLocale}
            size="sm"
          />
`
    : ''
}          <Typography
            component="p"
            size="xs"
            variant="muted"
          >
            {t('brand.copyright', {
              brand: brand.name,
              year: String(new Date().getFullYear()),
            })}
          </Typography>
        </Flex>
      </Layout.Footer>
    </Layout>
  )
}

/**
 * Which application asked decides how its sign-in looks: the \`client_id\` on
 * the address names it, and the client registry names the layout.
 */
export function AuthLayout({ children, clientId }: AuthLayoutProps) {
  return (
    <AuthFrame arrangement={signInLayoutOf(clientId)}>{children}</AuthFrame>
  )
}
`
}

export function generateAuthScreens(context: ScreenContext): GeneratedFiles {
  const { scope } = context
  const multilingual = context.locales.length > 1

  return {
    'src/layouts/auth-layout/auth-layout.test.tsx': renderAuthLayoutTest(
      context,
      multilingual,
    ),
    'src/layouts/auth-layout/auth-layout.tsx': renderAuthLayout(
      scope,
      multilingual,
    ),
    'src/layouts/auth-layout/auth-layout.types.ts': `import type { ReactNode } from 'react'

import type { SignInLayout } from '${scope}/oauth-clients'

export type AuthLayoutProps = {
  children: ReactNode
  /** The application that asked for the sign-in (\`client_id\`); empty when the page was opened directly. */
  clientId: string
}

export type AuthFrameProps = {
  arrangement: SignInLayout
  children: ReactNode
}
`,
  }
}
