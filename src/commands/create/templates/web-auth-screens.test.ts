import { describe, expect, it } from 'vitest'

import { featuresOf } from '../questions/features.js'
import { generateWebFiles } from './web.js'

// The password, a provider and a code: every screen the app may have.
const WAYS_IN = featuresOf({
  sign_in: [
    'password',
    'google',
    'email_code',
  ],
})

function generate(
  locales: ('en' | 'pt-br')[] = [
    'pt-br',
    'en',
  ],
) {
  return generateWebFiles({
    apiBaseUrl: 'http://localhost:3000',
    audience: 'auth',
    baseLocale: locales[0] ?? 'en',
    dependencies: {},
    devDependencies: {},
    domains: [],
    features: WAYS_IN,
    kind: 'auth',
    locales,
    name: 'auth',
    project: 'acme',
    scope: '@acme',
  })
}

const files = generate()
const paths = Object.keys(files)

/** The source a person reads and runs: not the tests, not the generated SDK. */
const screens = paths.filter((path) => {
  const isReadSource =
    /^src\/(?:features|layouts|routes|hooks|support)\/.+\.tsx?$/u.test(path)

  if (!isReadSource) {
    return false
  }

  const isTest = /\.test\.tsx?$/u.test(path)

  if (isTest) {
    return false
  }

  const isTestSupport = path.startsWith('src/support/test/')

  return !isTestSupport
})

describe('the auth app', () => {
  it('has no src/api: the SDK is called directly, the helpers live in support', () => {
    expect(paths.filter((path) => path.startsWith('src/api/'))).toEqual([])
    expect(paths).toContain(
      'src/support/browser-time-zone/browser-time-zone.ts',
    )
    expect(paths).toContain('src/support/sign-in-url/sign-in-url.ts')

    for (const path of screens) {
      expect(files[path], path).not.toContain('@/api/')
      expect(files[path], path).not.toContain('inLocale')
    }
  })

  it('has no screen component: the routes compose the forms', () => {
    expect(paths.filter((path) => /-screen(?:\/|\.)/u.test(path))).toEqual([])
    expect(files['src/routes/_auth/index.tsx']).toContain('<UserSignInForm')
    expect(files['src/routes/_auth/sign-up.tsx']).toContain('<UserSignUpForm')
    expect(files['src/routes/_auth/code.tsx']).toContain('<UserCodeSignInForm')
    expect(files['src/routes/_auth/forgot-password.tsx']).toContain(
      '<UserPasswordResetForm',
    )
    expect(files['src/routes/_auth/organization.tsx']).toContain(
      '<OrganizationChoiceList',
    )
    expect(files['src/routes/_auth/invitation.tsx']).toContain(
      '<InvitationAcceptance',
    )
  })

  it("proves each page by its E2E at the route's path, never by a test beside the route", () => {
    for (const route of [
      'index',
      'sign-up',
      'code',
      'forgot-password',
      'organization',
      'invitation',
    ]) {
      expect(paths, route).not.toContain(`src/routes/_auth/-${route}.test.tsx`)
      expect(paths, route).toContain(`e2e/${route}.e2e.test.ts`)
    }
  })

  it('declares every props type in a .types.ts, never in the component', () => {
    for (const path of screens.filter((path) => path.endsWith('.tsx'))) {
      expect(files[path], path).not.toMatch(/\btype \w*Props\b\s*=/u)
    }
  })

  it('takes every form schema from the SDK, never a hand-written z.object', () => {
    const forms = screens.filter((path) => path.includes('/components/'))

    expect(forms.length).toBeGreaterThan(0)

    for (const path of forms) {
      expect(files[path], path).not.toContain('z.object(')
      expect(files[path], path).not.toContain('@turystack/fields')
    }

    for (const path of forms.filter((path) =>
      /-form\.tsx$|acceptance\.tsx$/u.test(path),
    )) {
      expect(files[path], path).toMatch(
        /from '@\/~sdk\/[\w-]+\/[\w-]+\.schema'/u,
      )
    }
  })

  it('gives every field a placeholder', () => {
    for (const path of screens.filter((path) => path.endsWith('.tsx'))) {
      const source = files[path] ?? ''
      const fields = [
        ...source.matchAll(/<(?:Input|PasswordInput|OTPInput)\b[^>]*>/gsu),
      ]

      for (const field of fields) {
        expect(field[0], path).toMatch(/placeholder=\{t\('[\w.]+'\)\}/u)
      }
    }
  })

  it('measures the password as it is typed, says its rule on a refusal, and explains what an organization is', () => {
    const signUp =
      files[
        'src/features/sign-up/components/user-sign-up-form/user-sign-up-form.tsx'
      ] ?? ''

    // Roadmap 33 item 18: the strength meter stands where the rules were.
    expect(signUp).toContain('showStrength')
    expect(signUp).toContain(
      "error={errors.password ? t('password.hint') : undefined}",
    )
    expect(signUp).toContain("tooltip={t('organization.tooltip')}")
    expect(
      files[
        'src/features/code-sign-in/components/user-code-sign-in-form/user-code-sign-in-form.tsx'
      ],
    ).toContain("t('code.hint')")
  })

  it('writes no abbreviated transaction: transaction_id on the wire, transactionId in code', () => {
    for (const path of screens) {
      const source = files[path] ?? ''

      expect(source, path).not.toMatch(/\btx\b/u)
    }
  })

  it('frames the forms with the shared language switch when there is more than one language', () => {
    const layout = files['src/layouts/auth-layout/auth-layout.tsx'] ?? ''

    expect(layout).toMatch(
      /import \{[^}]*\bApplicationLocaleSwitcher\b[^}]*\} from '@acme\/web-ui'/u,
    )
    expect(
      generate([
        'en',
      ])['src/layouts/auth-layout/auth-layout.tsx'],
    ).not.toContain('ApplicationLocaleSwitcher')
  })

  it('reads what the sign-in is for off the address, asking the API nothing before the form', () => {
    expect(files['src/layouts/auth-layout/auth-layout.tsx']).toContain(
      'arrangement={signInLayoutOf(clientId)}',
    )
    expect(files['src/routes/_auth.tsx']).toContain(
      '<AuthLayout clientId={search.client_id}>',
    )

    for (const path of paths.filter((path) => path.startsWith('src/routes/'))) {
      expect(files[path], path).not.toMatch(/beforeLoad: async/u)
    }
  })

  it('starts over for an address with no transaction, or a client this project does not hold', () => {
    expect(files['src/routes/_auth.tsx']).toContain(
      'if (!isSignInPending(search) && !isInvitation && !isProviderAnswer) {',
    )
    expect(files['src/routes/_auth/invitation.tsx']).toContain(
      "transactionId={isSignInPending(search) ? search.transaction_id : ''}",
    )
  })

  it('paints the brand panel as the Layout aside, the whole height of the screen, only from lg', () => {
    const layout = files['src/layouts/auth-layout/auth-layout.tsx'] ?? ''

    expect(layout).toMatch(
      /<Layout\s+aside=\{arrangement === 'split' \? brandPanel : undefined\}\s+asideFrom="lg"\s+columnSpan=\{3\}\s+variant="centered"\s*>/u,
    )
    expect(layout).toMatch(
      /const brandPanel = \(\s*<Layout\.Content\s+bg="gradient"\s+maxWidth="sm"\s+span=\{2\}\s*>/u,
    )
  })
})
