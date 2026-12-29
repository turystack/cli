import type { GeneratedFiles } from '../../../workspace/fs.js'

// turystack-proof:pattern-data — this file emits a package's source as text.

export const WEB_UI_ENTRY = 'src/index.ts'

/** What the package's barrel gains, each line after the one it follows. */
export const OPEN_WEB_UI_EXPORTS = [
  {
    after: "export * from '@/layouts/application-shell/index.js'\n",
    line: "export * from '@/layouts/open-application-layout/index.js'\n",
  },
  {
    after: "export * from '@/ui/application-setting-row/index.js'\n",
    line: "export * from '@/ui/open-application-welcome/index.js'\n",
  },
] as const

const LAYOUT = `import { brand } from '__SCOPE__/brand'
import { Flex, Image, Layout, Typography } from '@turystack/react-ui'

import type { OpenApplicationLayoutProps } from '@/layouts/open-application-layout/open-application-layout.types.js'

/** The frame of a page anyone opens: the brand above it, no account and no session. */
export function OpenApplicationLayout({
  children,
}: OpenApplicationLayoutProps) {
  return (
    <Layout>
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
      <Layout.Main>{children}</Layout.Main>
    </Layout>
  )
}
`

const LAYOUT_TEST = `import { screen, within } from '@testing-library/react'
import { renderWithProviders } from '@turystack/react-testing'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { brand } from '__SCOPE__/brand'

import { OpenApplicationLayout } from '@/layouts/open-application-layout/open-application-layout.js'

describe('OpenApplicationLayout', () => {
  it('frames the page under the brand, with no account and no session', async () => {
    const { container } = renderWithProviders(
      <OpenApplicationLayout>
        <h1>the page</h1>
      </OpenApplicationLayout>,
    )

    expect(
      within(screen.getByRole('banner')).getByText(brand.name),
    ).toBeDefined()
    expect(within(screen.getByRole('main')).getByText('the page')).toBeDefined()
    expect(await axe(container)).toHaveNoViolations()
  })
})
`

const WELCOME = `import { brand } from '__SCOPE__/brand'
import { HomeIcon } from '@turystack/react-icons'
import { Button } from '@turystack/react-ui'

import { ApplicationPageHeader } from '@/ui/application-page-header/index.js'
import type { OpenApplicationWelcomeProps } from '@/ui/open-application-welcome/open-application-welcome.types.js'

/** The first page of a public app: the product, and the way in for who has an account. */
export function OpenApplicationWelcome({
  description,
  enterLabel,
  homeHref,
  onSignIn,
  signedIn,
  signInLabel,
}: OpenApplicationWelcomeProps) {
  return (
    <ApplicationPageHeader
      action={
        signedIn ? (
          <Button href={homeHref}>{enterLabel}</Button>
        ) : (
          <Button onClick={onSignIn}>{signInLabel}</Button>
        )
      }
      description={description}
      icon={<HomeIcon size={16} />}
      title={brand.name}
    />
  )
}
`

const WELCOME_TEST = `import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '@turystack/react-testing'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { brand } from '__SCOPE__/brand'

import { OpenApplicationWelcome } from '@/ui/open-application-welcome/open-application-welcome.js'

function mount(signedIn: boolean) {
  const onSignIn = vi.fn()
  const { container } = renderWithProviders(
    <OpenApplicationWelcome
      description="Anyone reads this"
      enterLabel="Go to your area"
      homeHref="/home"
      onSignIn={onSignIn}
      signedIn={signedIn}
      signInLabel="Sign in"
    />,
  )

  return {
    container,
    onSignIn,
  }
}

describe('OpenApplicationWelcome', () => {
  it('welcomes a person signed out under the brand, and hands the way in up', async () => {
    const { container, onSignIn } = mount(false)

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: brand.name,
      }),
    ).toBeDefined()
    expect(screen.getByText('Anyone reads this')).toBeDefined()
    expect(onSignIn).not.toHaveBeenCalled()

    await userEvent.click(
      screen.getByRole('button', {
        name: 'Sign in',
      }),
    )

    expect(onSignIn).toHaveBeenCalledTimes(1)
    expect(await axe(container)).toHaveNoViolations()
  })

  it('leads a person signed in to their own area', () => {
    mount(true)

    expect(
      screen
        .getByRole('link', {
          name: 'Go to your area',
        })
        .getAttribute('href'),
    ).toBe('/home')
  })
})
`

const FILES: GeneratedFiles = {
  'src/layouts/open-application-layout/index.ts': `export * from '@/layouts/open-application-layout/open-application-layout.js'
export type * from '@/layouts/open-application-layout/open-application-layout.types.js'
`,
  'src/layouts/open-application-layout/open-application-layout.test.tsx':
    LAYOUT_TEST,
  'src/layouts/open-application-layout/open-application-layout.tsx': LAYOUT,
  'src/layouts/open-application-layout/open-application-layout.types.ts': `import type { PropsWithChildren } from 'react'

export type OpenApplicationLayoutProps = PropsWithChildren
`,
  'src/ui/open-application-welcome/index.ts': `export * from '@/ui/open-application-welcome/open-application-welcome.js'
export type * from '@/ui/open-application-welcome/open-application-welcome.types.js'
`,
  'src/ui/open-application-welcome/open-application-welcome.test.tsx':
    WELCOME_TEST,
  'src/ui/open-application-welcome/open-application-welcome.tsx': WELCOME,
  'src/ui/open-application-welcome/open-application-welcome.types.ts': `export type OpenApplicationWelcomeProps = {
  description: string
  enterLabel: string // the way to their own area, for who is signed in
  homeHref: string // where that area starts
  onSignIn: () => void
  signedIn: boolean
  signInLabel: string // the way in, for who is not
}
`,
}

/**
 * What `packages/web-ui` gains with the repository's first public app: the
 * frame and the first page of its open tree, one of each for every public
 * app. `entry` is the package's barrel, as it is.
 */
export function generateOpenWebUiFiles(
  scope: string,
  entry: string,
): GeneratedFiles {
  return {
    ...Object.fromEntries(
      Object.entries(FILES).map(([path, source]) => [
        path,
        source.replaceAll('__SCOPE__', scope),
      ]),
    ),
    [WEB_UI_ENTRY]: OPEN_WEB_UI_EXPORTS.reduce(
      (source, { after, line }) =>
        source.replace(after, () => `${after}${line}`),
      entry,
    ),
  }
}
