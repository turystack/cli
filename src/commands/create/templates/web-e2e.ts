import type { GeneratedFiles } from '../../../workspace/fs.js'
import {
  LOCALE_NAMES,
  LOCALE_TAGS,
  type SupportedLocale,
} from '../../../workspace/locales.js'
import type { Feature, Features } from '../questions/features.js'
import type { AppPeople } from '../questions/types.js'
import { hasHistory } from './audit-copy.js'
import { signInContactOf } from './contact-copy.js'
import { memberAccess } from './i18n.js'
import { hasNotices } from './notification-copy.js'
import { productAppOf } from './web.js'
import { SHIPPED_ROLES_COPY } from './web-iam-copy.js'
import {
  hasCompany,
  isPlatformApp,
  isSecuredAudience,
  switcherOf,
} from './web-screens.js'

// turystack-proof:pattern-data — this file emits a web app's E2E suite as source text.

/**
 * The E2E suite of a web app (roadmap 29, §4; roadmap 31, item 10): one
 * suite, two targets, as the API's. Playwright drives the app's own site in a
 * browser and seeds through the API's test audience: one run per execution,
 * a tenant per file, everything removed at the end, and in `prd` no write but
 * the sign-in.
 *
 * - **one file per page route, at the route's path**:
 *   `src/routes/_app/settings/members.tsx` → `e2e/settings/members.e2e.test.ts`
 *   (pathless layouts dropped; the technical routes — `__root`, `_app`,
 *   `_auth`, `callback` — have none, signing in to any page goes through
 *   them). A critical case carries the Playwright tag `@smoke`;
 * - `e2e/support/` holds what the files share and is no page;
 * - `pnpm test:e2e` — the `local` project: every case, against the API's
 *   local target and the sites' built `dist/` previewed, every night;
 *   `pnpm test:e2e:smoke` — `local-smoke`: the `@smoke` cases of the same
 *   target, in every pull request; `pnpm test:e2e:ui` — the same, in Playwright's UI;
 * - `pnpm test:smoke` — `stage-smoke`: the `@smoke` cases, against the stage
 *   just deployed, no retry;
 * - `pnpm test:e2e:full` — `stage-full`: every case, once a night, one
 *   retry and the flaky reported.
 *
 * Every selector is a role and a name, and every name is read from the app's
 * own messages — the sign-in screen's from their owner,
 * `<scope>/oauth-clients` — so a test reads what a person reads and no test
 * id is added to a component.
 */

/**
 * The scripts of the runs — the pull request's, the night's, E2E Smoke's and
 * E2E Full's — and the Playwright UI over the local target, where each scenario
 * runs on demand with its timeline.
 */
export const WEB_E2E_SCRIPTS = {
  'test:e2e': 'playwright test --project=local',
  'test:e2e:full': 'playwright test --project=stage-full',
  'test:e2e:smoke': 'playwright test --project=local-smoke',
  'test:e2e:ui': 'playwright test --project=local --ui',
  'test:smoke': 'playwright test --project=stage-smoke',
} as const

/** What `.gitignore` keeps out: the report of the last run. */
export const WEB_E2E_RESULTS = 'e2e-results'

export type WebE2eContext = {
  /** The app's folder, and for a product app the audience it consumes. */
  audience: string
  baseLocale: SupportedLocale
  /** What the project was asked for; the companies' suite without it. */
  features?: Features
  kind: 'audience' | 'auth'
  /** Every language the app ships, the base first; one by default. */
  locales?: readonly SupportedLocale[]
  /** Who uses the app; for the audiences `create` writes, its name says it. */
  people?: AppPeople
  /** The project's npm scope (`@acme`): the sign-in comes from its `oauth-clients`. */
  scope: string
}

/** The sites a local run previews: this app and the one it signs in through, or is sent from. */
function localSites(context: WebE2eContext): Record<string, string> {
  const other =
    context.kind === 'auth' ? productAppOf(context.features) : 'auth'
  const sites = {
    [context.audience]: '.',
    [other]: `../${other}`,
  }

  return Object.fromEntries(
    Object.entries(sites).sort(([left], [right]) => left.localeCompare(right)),
  )
}

function renderConfig(context: WebE2eContext): string {
  const sites = Object.entries(localSites(context))
    .map(([name, folder]) => {
      const isIdentifier = /^[a-z_$][\w$]*$/iu.test(name)

      return `      ${isIdentifier ? name : `'${name}'`}: '${folder}',`
    })
    .join('\n')

  return `import { playwrightE2eConfig } from '@turystack/react-testing/e2e/config'

/**
 * One suite, two targets: \`--project local\` (every case, against the API's
 * local target and the built sites previewed — every night; \`--ui\` opens it
 * in Playwright's UI), \`--project local-smoke\` (its @smoke cases, every pull
 * request), \`--project stage-smoke\` (the @smoke cases,
 * after every deploy, no retry) and \`--project stage-full\` (every case, once
 * a night, one retry). The browser opens this app's site — ${context.kind === 'auth' ? 'AUTH_APP_URL' : `${context.audience.replaceAll('-', '_').toUpperCase()}_ORIGIN`} on a
 * stage — and the run, the tenants and the cleanup go through the API's test
 * audience at API_URL with its TEST_API_KEY: on a stage from SSM, or the
 * repository's .env.
 */
export default playwrightE2eConfig({
  app: '${context.audience}',
  environmentFiles: [
    '../../.env',
  ],
  locale: '${LOCALE_TAGS[context.baseLocale]}',
  localTarget: {
    api: {
      folder: '../api',
      script: 'e2e:serve',
    },
    sites: {
${sites}
    },
  },
  root: import.meta.url,
})
`
}

function messagesImport(context: WebE2eContext): string {
  return `@/i18n/${context.baseLocale}/index`
}

/** What an account is found by on the screens: the expression a test reads it with. */
function contactOf(context: WebE2eContext): string {
  const listsPhones =
    context.features !== undefined && !context.features.has('email_required')

  return listsPhones ? 'String(tenant.phone)' : 'tenant.email'
}

function signsInByPhone(context: WebE2eContext): boolean {
  return (
    context.features !== undefined &&
    signInContactOf(context.features) === 'phone'
  )
}

/** The words of the sign-in's first field. */
function signInFieldOf(context: WebE2eContext): string {
  const contact = signsInByPhone(context) ? 'phone' : 'email'

  return context.features?.has('phone_proof')
    ? `identifier.${contact}`
    : contact
}

/** Whether a person moves to another e-mail by a code sent to it. */
function changesEmail(context: WebE2eContext): boolean {
  return context.features?.has('email_proof') !== false
}

/** Whether a person signs in with a password: the answer of a project that reads no other. */
function hasPassword(context: WebE2eContext): boolean {
  return context.features?.has('sign_in_password') !== false
}

/** The contact a code that signs in goes to, on the screen it is asked on. */
function codeContactOf(context: WebE2eContext): 'email' | 'phone' {
  const { features } = context
  const byPhone = signsInByPhone(context)

  if (!features?.has('sign_in_email_code')) {
    return 'phone'
  }

  return byPhone && features.has('sign_in_phone_code') ? 'phone' : 'email'
}

/** A case that only reads, on every target: it is the smoke's. */
const SMOKE = `{
      tag: '@smoke',
    },`

// ─── apps/auth ───────────────────────────────────────────────────────────────

const WRONG_PASSWORD = (context: WebE2eContext) => `  test(
    'is refused a wrong password, in words',
    ${SMOKE}
    async ({ page, stage, tenant }) => {
      await page.goto(siteOrigin(stage, '${productAppOf(context.features)}'))
      await page
        .getByLabel(iam.signIn.${signInFieldOf(context)}.label, {
          exact: true,
        })
        .fill(${signsInByPhone(context) ? 'String(tenant.phone)' : 'tenant.email'})
      await page
        .getByLabel(iam.signIn.password.label, {
          exact: true,
        })
        .fill('not-the-password-of-this-owner')
      await page
        .getByRole('button', {
          exact: true,
          name: iam.signIn.submit,
        })
        .click()

      await expect(page.getByText(iam.errors.invalid_credentials)).toBeVisible()
      expect(new URL(page.url()).origin).toBe(siteOrigin(stage, 'auth'))
    },
  )
`

/** The first screen asks for a code: a real one, read from the run's mailbox. */
const SIGN_IN_BY_CODE = (context: WebE2eContext) => {
  const contact = codeContactOf(context)
  const person = hasCompany(context.features) ? 'tenant' : 'operator'
  const value =
    contact === 'phone' ? `String(${person}.phone)` : `${person}.email`
  const operator = hasCompany(context.features)
    ? ''
    : "      const operator = await run.createOperator('operator-code')\n"
  const field = context.features?.has('phone_proof')
    ? `signIn.identifier.${contact}`
    : 'code.email'

  return `  test(
    'signs in with the code the run’s mailbox received, and no other',
    async ({ page, run, stage${hasCompany(context.features) ? ', tenant' : ''} }) => {
      const application = siteOrigin(stage, '${productAppOf(context.features)}')
${operator}
      await page.goto(application)
      await page
        .getByLabel(iam.${field}.label, {
          exact: true,
        })
        .fill(${value})
      await page
        .getByRole('button', {
          exact: true,
          name: iam.code.send,
        })
        .click()

      const entry = page.getByRole('textbox', {
        name: iam.code.code.label,
      })

      await expect(entry).toBeVisible()

      await expect
        .poll(async () => (await run.lastMessage(${value}, 'iam.code'))?.code)
        .toBeTruthy()

      const sent = await run.lastMessage(${value}, 'iam.code')
      const code = String(sent?.code ?? '')

      await entry.fill(code === '000000' ? '111111' : '000000')
      await page
        .getByRole('button', {
          exact: true,
          name: iam.code.submit,
        })
        .click()
      await expect(page.getByRole('alert')).toBeVisible()

      await entry.fill(code)
      await page
        .getByRole('button', {
          exact: true,
          name: iam.code.submit,
        })
        .click()
      await page.waitForURL((url) => url.origin === application, {
        waitUntil: 'commit',
      })
    },
  )
`
}

/** Only a provider signs in: the screen asks for nothing a person types. */
const SIGN_IN_BY_PROVIDER = (context: WebE2eContext) => `  test(
    'is asked for nothing to type',
    ${SMOKE}
    async ({ page, stage }) => {
      ${onSignIn(context)}

      await expect(page.getByRole('textbox')).toHaveCount(0)
    },
  )
`

/** Whether the first screen is the one a code signs in on. */
function byCode(context: WebE2eContext): boolean {
  return !hasPassword(context) && context.features?.has('sign_in_code') === true
}

/** With no password to type, the test audience signs the operator in. */
function handsOperator(context: WebE2eContext): boolean {
  return !hasCompany(context.features) && !hasPassword(context)
}

function secondCaseOf(context: WebE2eContext): string {
  if (hasPassword(context)) {
    return WRONG_PASSWORD(context)
  }

  return byCode(context)
    ? SIGN_IN_BY_CODE(context)
    : SIGN_IN_BY_PROVIDER(context)
}

/** Who the first case signs in: the backoffice opens to an operator alone. */
function firstSignInOf(context: WebE2eContext): string {
  if (hasCompany(context.features)) {
    return 'await signIn(page, tenant)'
  }

  return hasPassword(context)
    ? `const operator = await run.createOperator('operator-signs-in')

      await signIn(page, operator, String(operator.operator_password))`
    : `await signInOperator(page, {
        label: 'operator-signs-in',
        run,
      })`
}

/** `routes/_auth/index.tsx`: the sign-in itself. */
const AUTH_INDEX = (
  context: WebE2eContext,
) => `import { expect, ${handsOperator(context) ? 'signInOperator, ' : ''}siteOrigin, test } from '@turystack/react-testing/e2e'

import messages from '${messagesImport(context)}'

import { brand } from '${context.scope}/brand'${handsOperator(context) ? '' : `\nimport { signIn } from '${context.scope}/oauth-clients/e2e'`}

const { iam } = messages

test.describe('a visitor of the ${productAppOf(context.features)}, sent to sign in', () => {
  test(
    'signs the ${hasCompany(context.features) ? 'owner' : 'operator'} in, and is sent back to the ${productAppOf(context.features)}',
    ${SMOKE}
    async ({ page, ${hasCompany(context.features) ? 'stage, tenant' : 'run, stage'} }) => {
      const application = siteOrigin(stage, '${productAppOf(context.features)}')

      await page.goto(application)
      await expect(
        page.getByRole('heading', {
          name: iam.signIn.title.replace('{brand}', brand.name),
        }),
      ).toBeVisible()
      expect(new URL(page.url()).origin).toBe(siteOrigin(stage, 'auth'))

      ${firstSignInOf(context)}

      expect(new URL(page.url()).origin).toBe(application)
    },
  )

${secondCaseOf(context)}})
`

/** The opening of every other auth page: the sign-in screen, inside one authorization. */
const onSignIn = (
  context: WebE2eContext,
) => `await page.goto(siteOrigin(stage, '${productAppOf(context.features)}'))
      await expect(
        page.getByRole('heading', {
          name: iam.signIn.title.replace('{brand}', brand.name),
        }),
      ).toBeVisible()`

/**
 * The imports of an auth page's test. `titled` brings the brand in: a test
 * that finds the sign-in or sign-up heading fills its `{brand}` with the
 * brand's name, as the screen does.
 */
function authImports(
  context: WebE2eContext,
  titled = false,
  shell = false,
): string {
  const brand = titled
    ? `\n\nimport { brand } from '${context.scope}/brand'`
    : ''

  return `import { expect, siteOrigin, test } from '@turystack/react-testing/e2e'

import messages from '${messagesImport(context)}'${brand}

const { ${shell ? 'app, ' : ''}iam } = messages`
}

/** The codes prove an account that already exists: it keeps its details, and gains the organization typed. */
function existingAccountCase(context: WebE2eContext): string {
  const has = (feature: Feature) => context.features?.has(feature) === true
  const codes = [
    ...(has('sign_up_email_code')
      ? [
          {
            contact: 'tenant.email',
            field: 'email',
          },
        ]
      : []),
    ...(has('sign_up_phone_code')
      ? [
          {
            contact: 'String(tenant.phone)',
            field: 'phone',
          },
        ]
      : []),
  ]

  if (codes.length === 0) {
    return ''
  }

  const fields = [
    {
      name: 'name',
      value: "'Another Name'",
    },
    ...(has('email_required')
      ? [
          {
            name: 'email',
            value: 'tenant.email',
          },
        ]
      : []),
    ...(has('phone_required')
      ? [
          {
            name: 'phone',
            value: 'String(tenant.phone)',
          },
        ]
      : []),
    {
      name: 'organization',
      value: "'Outra Viagens'",
    },
    ...(hasPassword(context)
      ? [
          {
            name: 'password',
            value: "'Lagoa-Azul-Serena-42'",
          },
        ]
      : []),
  ]

  return `
  test('gives who already has an account the new organization, and says so', async ({
    page,
    run,
    stage,
    tenant,
  }) => {
    const application = siteOrigin(stage, '${productAppOf(context.features)}')

    ${onSignIn(context)}

    await page
      .getByRole('button', {
        name: iam.signIn.signUp,
      })
      .click()
${fields
  .map(
    ({ name, value }) => `    await page
      .getByLabel(iam.signUp.${name}.label, {
        exact: true,
      })
      .fill(${value})
`,
  )
  .join('')}    await page
      .getByRole('button', {
        exact: true,
        name: iam.signUp.submit,
      })
      .click()
${codes
  .map(
    ({ contact, field }) => `
    await expect
      .poll(async () => (await run.lastMessage(${contact}, 'iam.code'))?.code)
      .toBeTruthy()

    const ${field}Sent = await run.lastMessage(${contact}, 'iam.code')

    await page
      .getByRole('textbox', {
        name: iam.signUp.code.${field},
      })
      .fill(String(${field}Sent?.code ?? ''))
`,
  )
  .join('')}
    await page
      .getByRole('button', {
        exact: true,
        name: iam.signUp.code.submit,
      })
      .click()
    await expect(
      page.getByRole('heading', {
        name: app.accountExisted.title,
      }),
    ).toBeVisible()

    await page
      .getByRole('button', {
        exact: true,
        name: app.accountExisted.continue,
      })
      .click()
    await page.waitForURL((url) => url.origin === application, {
      waitUntil: 'commit',
    })
  })
`
}

/** `routes/_auth/sign-up.tsx`. */
const AUTH_SIGN_UP = (
  context: WebE2eContext,
) => `${authImports(context, true, existingAccountCase(context) !== '')}

test.describe('a visitor creating an account', () => {
  test('opens the sign-up from the sign-in, and goes back to sign in', async ({
    page,
    stage,
  }) => {
    ${onSignIn(context)}

    await page
      .getByRole('button', {
        name: iam.signIn.signUp,
      })
      .click()
    await expect(
      page.getByRole('heading', {
        name: iam.signUp.title.replace('{brand}', brand.name),
      }),
    ).toBeVisible()

    await page
      .getByRole('button', {
        exact: true,
        name: iam.signUp.signIn,
      })
      .click()
    await expect(
      page.getByRole('heading', {
        name: iam.signIn.title.replace('{brand}', brand.name),
      }),
    ).toBeVisible()
  })
${existingAccountCase(context)}})
`

/** `routes/_auth/sign-up.tsx` where no site of this project is the customers': the address stays closed. */
const AUTH_SIGN_UP_CLOSED = (
  context: WebE2eContext,
) => `${authImports(context, true)}

test.describe('a visitor opening the sign-up of an app of the team', () => {
  test('is sent back to the sign-in: only who is invited has an account', async ({
    page,
    stage,
  }) => {
    ${onSignIn(context)}
    await expect(page).toHaveURL(/transaction_id=/u)

    const search = new URL(page.url()).search

    await page.goto(\`\${siteOrigin(stage, 'auth')}/sign-up\${search}\`)

    await expect(
      page.getByRole('heading', {
        name: iam.signIn.title.replace('{brand}', brand.name),
      }),
    ).toBeVisible()
    expect(new URL(page.url()).pathname).toBe('/')
  })
})
`

/** `routes/_auth/forgot-password.tsx`. */
const AUTH_FORGOT_PASSWORD = (
  context: WebE2eContext,
) => `${authImports(context, true)}

test.describe('a visitor who forgot the password', () => {
  test('opens the reset from the sign-in, and goes back to sign in', async ({
    page,
    stage,
  }) => {
    ${onSignIn(context)}

    await page
      .getByRole('button', {
        name: iam.signIn.forgotPassword,
      })
      .click()
    await expect(
      page.getByRole('heading', {
        name: iam.reset.title,
      }),
    ).toBeVisible()

    await page
      .getByRole('button', {
        name: iam.reset.backToSignIn,
      })
      .click()
    await expect(
      page.getByRole('heading', {
        name: iam.signIn.title.replace('{brand}', brand.name),
      }),
    ).toBeVisible()
  })
})
`

/** `routes/_auth/code.tsx`. */
const AUTH_CODE = (context: WebE2eContext) => `${authImports(context, true)}

test.describe('a visitor signing in by a code', () => {
  test('opens the sign-in by code, and goes back to the password', async ({
    page,
    stage,
  }) => {
    ${onSignIn(context)}

    await page
      .getByRole('button', {
        name: iam.signIn.useCode,
      })
      .click()
    await expect(
      page.getByRole('heading', {
        name: iam.code.title,
      }),
    ).toBeVisible()

    await page
      .getByRole('button', {
        name: iam.code.usePassword,
      })
      .click()
    await expect(
      page.getByRole('heading', {
        name: iam.signIn.title.replace('{brand}', brand.name),
      }),
    ).toBeVisible()
  })
})
`

/** `routes/_auth/invitation.tsx`: a link without its invitation says so, in place of the form. */
const AUTH_INVITATION = (context: WebE2eContext) => `${authImports(context)}

test.describe('a visitor following an invitation link', () => {
  test('is told the invitation cannot be accepted when the link carries none', async ({
    page,
    stage,
  }) => {
    await page.goto(\`\${siteOrigin(stage, 'auth')}/invitation\`)

    await expect(
      page.getByRole('heading', {
        name: iam.invitation.unavailable,
      }),
    ).toBeVisible()
    await expect(page.getByText(iam.invitation.noToken)).toBeVisible()
  })
})
`

/** `routes/_auth/organization.tsx`: opened outside an authorization, the default client starts one. */
const AUTH_ORGANIZATION = (
  context: WebE2eContext,
) => `${authImports(context, true)}

test.describe('a visitor on the organization choice', () => {
  test('is sent to the console to start a sign-in when none is pending', async ({
    page,
    stage,
  }) => {
    await page.goto(\`\${siteOrigin(stage, 'auth')}/organization\`)

    await expect(
      page.getByRole('heading', {
        name: iam.signIn.title.replace('{brand}', brand.name),
      }),
    ).toBeVisible()
    expect(new URL(page.url()).searchParams.get('transaction_id')).toBeTruthy()
  })
})
`

/** `routes/_auth/social-callback.tsx`: where a provider sends the browser back. */
const AUTH_SOCIAL_CALLBACK = (
  context: WebE2eContext,
) => `${authImports(context)}

test.describe("a provider's landing page", () => {
  test(
    'refuses an answer no sign-in of this tab asked for, with the way back',
    ${SMOKE}
    async ({ page, stage }) => {
      await page.goto(
        \`\${siteOrigin(stage, 'auth')}/social-callback#id_token=forged&state=forged\`,
      )

      await expect(page.getByText(iam.social.failed)).toBeVisible()
      await expect(
        page.getByRole('button', {
          name: iam.social.back,
        }),
      ).toBeVisible()
    },
  )
})
`

// ─── product apps ────────────────────────────────────────────────────────────

/**
 * `e2e/support/account.ts`: the account in the shell, as a person reaches
 * it — the avatar at the end of the header, in every app — and the
 * settings it opens.
 */
function renderAccountSupport(context: WebE2eContext): string {
  return `import type { Locator, Page } from '@playwright/test'

import messages from '${messagesImport(context)}'

const { app, iam } = messages

export type AccountSection = 'profile' | 'preferences'${isSecuredAudience(context.audience) ? ` | ${hasPassword(context) ? "'security' | " : ''}'sessions'` : ''}

/** The trigger of the account menu: the avatar, the last button of the header. */
export function accountMenu(page: Page): Locator {
  return page.getByRole('banner').getByRole('button').last()
}

/** Opens the person's settings on a section, from the account menu; answers the dialog. */
export async function openAccountSettings(
  page: Page,
  section: AccountSection,
): Promise<Locator> {
  await accountMenu(page).click()
  await page
    .getByRole('menuitem', {
      name: iam.account[section].label,
    })
    .click()

  return page.getByRole('dialog', {
    name: iam.account[section].label,
  })
}

/** Signs out from the account menu: its last row, then the confirmation. */
export async function signOutFromAccountMenu(page: Page): Promise<void> {
  await accountMenu(page).click()
  await page.getByRole('menuitem').last().click()
  await page
    .getByRole('alertdialog', {
      name: app.account.signOutTitle,
    })
    .getByRole('button', {
      exact: true,
      name: app.account.signOut,
    })
    .click()
}
`
}

function productImports(
  context: WebE2eContext,
  options: {
    /** The brand's import, for a test that finds the sign-in heading it names. */
    brand?: boolean
    fromSignIn?: string
    fromSuite?: string
    fromSupport?: string
    node?: string
    nested?: boolean
  } = {},
): string {
  const support = options.nested ? '../support/account' : './support/account'

  return `${options.node ? `${options.node}\n\n` : ''}import { expect, ${options.fromSuite ?? ''}test } from '@turystack/react-testing/e2e'

import messages from '${messagesImport(context)}'

${options.brand ? `import { brand } from '${context.scope}/brand'\n` : ''}import { ${options.fromSignIn ?? 'signIn'} } from '${context.scope}/oauth-clients/e2e'
${options.fromSupport ? `\nimport { ${options.fromSupport} } from '${support}'\n` : ''}`
}

/** The opening of a product app's test: the app sends the browser to sign in, and back to the page asked for. */
function signedInAt(path: string, landed: string): string {
  return `await page.goto('${path}')
      await signIn(page, tenant)
      await expect(${landed}).toBeVisible()`
}

/** The same, for an app of the platform's team: whoever signs in is an operator. */
function operatorAt(path: string, landed: string): string {
  return `await page.goto('${path}')
      await signInOperator(page, {
        label: 'operator-home',
        run,
      })
      await expect(${landed}).toBeVisible()`
}

/** An app of the platform's team lets nobody else in: its case on every target. */
const OPERATOR_ONLY = `  test(
    'keeps out a person outside the platform at the sign-in, before any session exists',
    ${SMOKE}
    async ({ page, tenant }) => {
      await page.goto('/')
      await signInRefused(page, tenant)

      await expect(page.getByText(iam.home.empty.title)).toHaveCount(0)
    },
  )

`

const HOME_LANDED = 'page.getByText(iam.home.empty.title)'

/**
 * The account's choices, proved in a browser: the dark appearance from the
 * menu (roadmap 33 item 27), and — where the app ships another language —
 * the language from the Preferences, the only place it lives (item 44),
 * each applied at once and kept after a reload.
 * `signedIn` signs the person in and lands them at home, from the fixture
 * `person` names: the file's tenant, or the run an operator is made in.
 */
function accountChoiceCases(
  context: WebE2eContext,
  signedIn: string,
  person: 'run' | 'tenant',
): string {
  const another = anotherLocale(context)

  return `  test(
    'switches to the dark appearance from the account menu, at once, and keeps it after a reload',
    async ({ page, ${person} }) => {
      ${signedIn}

      await accountMenu(page).click()
      await page
        .getByRole('group', {
          name: components.accountMenu.appearance,
        })
        .getByRole('menuitemradio', {
          name: components.colorSchemeSwitcher.dark,
        })
        .click()
      await expect(page.locator('html')).toHaveClass(/\\bdark\\b/u)

      await page.reload()
      await expect(page.getByText(iam.home.empty.title)).toBeVisible()
      await expect(page.locator('html')).toHaveClass(/\\bdark\\b/u)
    },
  )
${
  another
    ? `
  test(
    'switches the language in the preferences, at once, and keeps it after a reload',
    async ({ page, ${person} }) => {
      ${signedIn}

      await accountMenu(page).click()
      await expect(page.getByRole('menu')).toBeVisible()
      await expect(
        page.getByRole('menuitemradio', {
          name: '${LOCALE_NAMES[another]}',
        }),
      ).toHaveCount(0)
      await page.keyboard.press('Escape')
      // Opened again while it still closes, the menu takes its rows away mid-click.
      await expect(page.getByRole('menu')).toHaveCount(0)

      const settings = await openAccountSettings(page, 'preferences')

      await settings
        .getByRole('combobox', {
          name: app.locale.label,
        })
        .click()
      await page
        .getByRole('option', {
          exact: true,
          name: '${LOCALE_NAMES[another]}',
        })
        .click()
      // The dialog is titled in the new language too.
      await expect(
        page.getByRole('combobox', {
          name: anotherMessages.app.locale.label,
        }),
      ).toContainText('${LOCALE_NAMES[another]}')
      await page.keyboard.press('Escape')
      await expect(
        page.getByText(anotherMessages.iam.home.empty.title),
      ).toBeVisible()

      await page.reload()
      await expect(
        page.getByText(anotherMessages.iam.home.empty.title),
      ).toBeVisible()

      // The file's tenant is shared: the language goes back, so the next case reads the base one.
      await accountMenu(page).click()
      await page
        .getByRole('menuitem', {
          name: anotherMessages.iam.account.preferences.label,
        })
        .click()
      await page
        .getByRole('dialog', {
          name: anotherMessages.iam.account.preferences.label,
        })
        .getByRole('combobox', {
          name: anotherMessages.app.locale.label,
        })
        .click()
      await page
        .getByRole('option', {
          exact: true,
          name: '${LOCALE_NAMES[context.baseLocale]}',
        })
        .click()
      await page.keyboard.press('Escape')
      await expect(page.getByText(iam.home.empty.title)).toBeVisible()
    },
  )
`
    : ''
}
`
}

/** A language the app ships beside its base, if any. */
function anotherLocale(context: WebE2eContext): SupportedLocale | undefined {
  return (context.locales ?? []).find((locale) => locale !== context.baseLocale)
}

/** The deletion's confirmation, opened from the end of the profile. */
const OPEN_ACCOUNT_DELETION = `const settings = await openAccountSettings(page, 'profile')

      await settings
        .getByRole('button', {
          exact: true,
          name: iam.profile.deletion.delete,
        })
        .click()

      const dialog = page.getByRole('alertdialog', {
        name: iam.profile.deletion.title,
      })
      const confirm = dialog.getByRole('button', {
        exact: true,
        name: iam.profile.deletion.delete,
      })`

/** An operator of the case's own deletes their account; another stays, so the platform is never left alone. */
const DELETE_OWN_ACCOUNT = `
  test(
    'deletes the own account from the profile, and is sent to sign in again',
    async ({ page, run }) => {
      await run.createOperator('operator-stays')
      await page.goto('/')
      await signInOperator(page, {
        label: 'operator-leaves',
        run,
      })
      await expect(page.getByText(iam.home.empty.title)).toBeVisible()

      ${OPEN_ACCOUNT_DELETION}

      await dialog.getByRole('checkbox').click()
      await confirm.click()

      await expect(signInHeading(page, brand.name)).toBeVisible()
    },
  )
`

/** The only owner of an organization reads what holds their account, and deletes nothing. */
const KEEP_LAST_OWNER = (signedIn: string) => `
  test(
    'keeps the account of the only owner, and says why',
    async ({ page, tenant }) => {
      ${signedIn}

      ${OPEN_ACCOUNT_DELETION}

      await expect(dialog.getByText(iam.errors.last_owner).first()).toBeVisible()
      await expect(confirm).toBeDisabled()
    },
  )
`

/** The person's photo, end to end in the browser: only there the storage takes a post from the site. */
function photoCase(signedIn: string, person: 'run' | 'tenant'): string {
  return `  test(
    'sends a photo in the account settings, sees it in the header after a reload, and removes it',
    async ({ page, ${person} }) => {
      ${signedIn}

      const photo = accountMenu(page).locator('img')

      await expect(photo).toHaveCount(0)

      const settings = await openAccountSettings(page, 'profile')

      await settings
        .getByRole('button', {
          exact: true,
          name: iam.profile.photo.sendLabel,
        })
        .click()

      const dialog = page.getByRole('dialog', {
        name: iam.profile.photo.title,
      })

      await dialog.locator('input[type="file"]').first().setInputFiles({
        buffer: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
          'base64',
        ),
        mimeType: 'image/png',
        name: 'ana.png',
      })
      await dialog
        .getByRole('button', {
          exact: true,
          name: iam.profile.photo.submit,
        })
        .click()
      await expect(page.getByText(iam.profile.photo.saved)).toBeVisible()

      // An image on screen: the browser read it from the storage by its address.
      await page.reload()
      await expect(photo).toBeVisible()

      const reopened = await openAccountSettings(page, 'profile')

      await reopened
        .getByRole('button', {
          exact: true,
          name: iam.profile.photo.removeLabel,
        })
        .click()
      await page
        .getByRole('alertdialog', {
          name: iam.profile.photo.removeTitle,
        })
        .getByRole('button', {
          exact: true,
          name: iam.profile.photo.remove,
        })
        .click()
      await expect(page.getByText(iam.profile.photo.removed)).toBeVisible()

      await page.reload()
      await expect(page.getByText(iam.home.empty.title)).toBeVisible()
      await expect(photo).toHaveCount(0)
    },
  )
`
}

/**
 * The linked accounts of a test person. No provider answers a test, so one is
 * linked only where a provider opens every account: there it is the only way
 * in, and stays. Elsewhere the person has none, and sees no card.
 */
function socialIdentityCase(
  context: WebE2eContext,
  signedIn: string,
  person: 'run' | 'tenant',
): string {
  const has = (feature: Feature) => context.features?.has(feature) === true

  if (!has('sign_in_social')) {
    return ''
  }

  if (has('account_form')) {
    return `
  test(
    'shows no linked accounts to who has none',
    async ({ page, ${person} }) => {
      ${signedIn}

      const settings = await openAccountSettings(page, 'profile')

      await expect(
        settings.getByRole('button', {
          exact: true,
          name: iam.profile.deletion.delete,
        }),
      ).toBeVisible()
      await expect(
        settings.getByText(iam.profile.socialIdentities.title),
      ).toHaveCount(0)
    },
  )
`
  }

  if (has('sign_in_code')) {
    return ''
  }

  return `
  test(
    'keeps the only linked account, and says why',
    async ({ page, ${person} }) => {
      ${signedIn}

      const settings = await openAccountSettings(page, 'profile')

      await expect(
        settings.getByText(iam.profile.socialIdentities.title),
      ).toBeVisible()

      const unlink = settings.getByRole('button', {
        name: iam.profile.socialIdentities.unlink,
      })

      await expect(unlink).toBeDisabled()
      await expect(unlink).toHaveAccessibleDescription(
        iam.errors.last_sign_in_method,
      )
    },
  )
`
}

/** The imports and constants the account menu's cases read. */
function accountChoiceImports(context: WebE2eContext): string {
  const another = anotherLocale(context)

  return `import { componentMessages } from '@turystack/react-i18n'
${another ? `\nimport anotherMessages from '@/i18n/${another}/index'\n` : ''}`
}

const CHANGE_PASSWORD = (signedIn: string) => `  test(
    'changes the password in the account settings, and signs in with the new one',
    async ({ newPage, page, tenant }) => {
      ${signedIn}

      // A dot between every character: random, never a run the password rules refuse.
      const password = \`E2e-\${[
        ...randomUUID().replaceAll('-', ''),
      ].join('.')}\`
      const settings = await openAccountSettings(page, 'security')

      await settings
        .getByRole('button', {
          exact: true,
          name: iam.security.password.change,
        })
        .click()

      const dialog = page.getByRole('dialog', {
        name: iam.security.password.title,
      })

      await dialog
        .getByLabel(iam.security.password.current, {
          exact: true,
        })
        .fill(String(tenant.owner_password))
      await dialog
        .getByLabel(iam.security.password.new, {
          exact: true,
        })
        .fill(password)
      await dialog
        .getByLabel(iam.security.password.confirmation, {
          exact: true,
        })
        .fill(password)
      await dialog
        .getByRole('button', {
          exact: true,
          name: iam.security.password.submit,
        })
        .click()
      await expect(page.getByText(iam.security.password.saved)).toBeVisible()

      const elsewhere = await newPage()

      await elsewhere.goto('/')
      await signIn(elsewhere, tenant, password)
      await expect(elsewhere.getByText(iam.home.empty.title)).toBeVisible()
      await elsewhere.close()
      // The file's tenant is shared by its cases: the rest sign in with the new password.
      tenant.owner_password = password
    },
  )

`

/** `routes/_app/index.tsx` of an organization's app: the home, and the account the shell opens over it. */
function productIndex(context: WebE2eContext): string {
  const secured = isSecuredAudience(context.audience)
  const isPlatform = isPlatformApp(context)
  const signedIn = isPlatform
    ? operatorAt('/', HOME_LANDED)
    : signedInAt('/', HOME_LANDED)
  const person = isPlatform ? 'run' : 'tenant'

  const another = anotherLocale(context)

  return `${productImports(context, {
    brand: secured,
    fromSignIn: isPlatform
      ? 'signInRefused'
      : secured
        ? 'signIn, signInHeading'
        : 'signIn',
    fromSuite: isPlatform ? 'signInOperator, ' : '',
    fromSupport: secured
      ? 'accountMenu, openAccountSettings, signOutFromAccountMenu'
      : 'accountMenu, openAccountSettings',
    node:
      secured && hasPassword(context)
        ? "import { randomUUID } from 'node:crypto'"
        : undefined,
  })}${accountChoiceImports(context)}
const { ${another || (secured && changesEmail(context)) ? 'app, ' : ''}iam } = messages

const components = componentMessages${memberAccess(context.baseLocale)}

test.describe('${isPlatform ? 'the platform’s team' : 'a person signed in'}, at home', () => {
${isPlatform ? OPERATOR_ONLY : ''}  test(
    'signs in through the sign-in app, and lands on the home',
    ${isPlatform ? '' : SMOKE}
    async ({ page, ${person} }) => {
      ${signedIn}
    },
  )

  test(
    'saves a new name in the account settings, and sees it after a reload',
    async ({ page, ${person} }) => {
      ${signedIn}

      const settings = await openAccountSettings(page, 'profile')

      // The name is a row; its Change opens a dialog that edits the name alone.
      await settings
        .getByRole('button', {
          exact: true,
          name: iam.profile.details.changeOf.replace(
            '{field}',
            iam.profile.name.label,
          ),
        })
        .click()

      const dialog = page.getByRole('dialog', {
        name: iam.profile.name.title,
      })

      await dialog
        .getByRole('textbox', {
          exact: true,
          name: iam.profile.name.label,
        })
        .fill('Ana Ribeiro Souza')
      await dialog
        .getByRole('button', {
          exact: true,
          name: iam.profile.name.submit,
        })
        .click()
      await expect(page.getByText(iam.profile.name.saved)).toBeVisible()

      await page.reload()
      await expect(page.getByText(iam.home.empty.title)).toBeVisible()

      const reopened = await openAccountSettings(page, 'profile')

      await expect(reopened.getByText('Ana Ribeiro Souza')).toBeVisible()
    },
  )

${photoCase(signedIn, person)}
${
  switcherOf(context.audience)
    ? `
  test(
    'renames the organization from its section of the account settings, and reads the new name at the head of the rail',
    async ({ page, tenant }) => {
      ${signedIn}

      const settings = await openAccountSettings(page, 'profile')

      await settings
        .getByRole('button', {
          exact: true,
          name: iam.organization.title,
        })
        .click()
      await page
        .getByRole('dialog', {
          name: iam.organization.title,
        })
        .getByRole('button', {
          exact: true,
          name: iam.organization.edit,
        })
        .click()

      const dialog = page.getByRole('dialog', {
        name: iam.organization.editTitle,
      })
      const name = dialog.getByRole('textbox', {
        exact: true,
        name: iam.organization.name,
      })

      await expect(name).not.toHaveValue('')
      await name.fill('Ribeiro Turismo E2E')
      await dialog
        .getByRole('button', {
          exact: true,
          name: iam.organization.save,
        })
        .click()
      await expect(page.getByText(iam.organization.saved)).toBeVisible()

      await page.reload()
      await expect(page.getByText('Ribeiro Turismo E2E').first()).toBeVisible()
    },
  )
`
    : ''
}
${accountChoiceCases(context, signedIn, person)}  test(
    'changes the time zone in the preferences, at once, and keeps it after a reload',
    async ({ page, ${person} }) => {
      ${signedIn}

      const settings = await openAccountSettings(page, 'preferences')
      const zone = settings.getByRole('combobox', {
        name: iam.profile.zone.label,
      })

      await zone.click()
      await page.keyboard.type('Tokyo')
      await page
        .getByRole('option', {
          exact: true,
          name: 'Asia/Tokyo',
        })
        .click()
      await expect(zone).toContainText('Asia/Tokyo')

      await page.reload()
      await expect(page.getByText(iam.home.empty.title)).toBeVisible()

      const reopened = await openAccountSettings(page, 'preferences')

      await expect(
        reopened.getByRole('combobox', {
          name: iam.profile.zone.label,
        }),
      ).toContainText('Asia/Tokyo')
    },
  )
${
  secured
    ? `${
        !changesEmail(context)
          ? ''
          : `
  test(
    'moves the account to a new e-mail with the code the run’s mailbox received, and reads the new address',
    async ({ page, run, tenant }) => {
      ${signedIn}

      // Still inside the run: the run's prefix, a suffix of this test.
      const next = tenant.email.replace('@', '-new@')
      const settings = await openAccountSettings(page, 'profile')

      await settings
        .getByRole('button', {
          exact: true,
          name: iam.profile.details.changeOf.replace(
            '{field}',
            iam.profile.details.email,
          ),
        })
        .click()

      const dialog = page.getByRole('dialog', {
        name: iam.profile.email.title,
      })

      await dialog
        .getByRole('textbox', {
          exact: true,
          name: iam.profile.email.newLabel,
        })
        .fill(next)
      await dialog
        .getByRole('button', {
          exact: true,
          name: app.codeVerification.send,
        })
        .click()
      await expect(dialog.getByText(app.codeVerification.sentTo)).toBeVisible()
      await expect(
        dialog.getByText(next, {
          exact: true,
        }),
      ).toBeVisible()

      await expect
        .poll(async () => (await run.lastMessage(next, 'iam.code'))?.code)
        .toBeTruthy()

      const sent = await run.lastMessage(next, 'iam.code')

      // Six digits send themselves: the dialog checks the code as the last one lands.
      await dialog
        .getByRole('textbox', {
          name: app.codeVerification.code,
        })
        .fill(String(sent?.code ?? ''))
      await expect(
        dialog.getByText(iam.profile.email.saved, {
          exact: true,
        }),
      ).toBeVisible()
      await dialog
        .getByRole('button', {
          exact: true,
          name: app.codeVerification.done,
        })
        .click()
      await expect(settings.getByText(next)).toBeVisible()
${
  signsInByPhone(context) && hasPassword(context)
    ? ''
    : `
      // The file's next sign-in reaches the account at its new address.
      tenant.email = next
`
}    },
  )
`
      }
${hasPassword(context) ? CHANGE_PASSWORD(signedIn) : ''}  test('sees the session in use as this device, in the account settings', async ({
    page,
    tenant,
  }) => {
    ${signedIn}

    const settings = await openAccountSettings(page, 'sessions')
    const sessions = settings.getByRole('list', {
      name: iam.security.sessions.list,
    })

    await expect(
      sessions.getByRole('listitem').filter({
        hasText: iam.security.sessions.thisDevice,
      }),
    ).toHaveCount(1)
    await expect(settings.getByRole('table')).toHaveCount(0)
  })

  test(
    'signs one other session out from its options, after the confirmation',
    async ({ newPage, page, tenant }) => {
      const elsewhere = await newPage()

      await elsewhere.goto('/')
      await signIn(elsewhere, tenant)
      await expect(elsewhere.getByText(iam.home.empty.title)).toBeVisible()
      ${signedIn}

      const settings = await openAccountSettings(page, 'sessions')
      const sessions = settings.getByRole('list', {
        name: iam.security.sessions.list,
      })
      const others = sessions.getByRole('listitem').filter({
        hasNotText: iam.security.sessions.thisDevice,
      })

      // The most recently used after this one: the page that signed in just before.
      await expect.poll(() => others.count()).toBeGreaterThan(0)
      await others.first().getByRole('button').click()
      await page
        .getByRole('menuitem', {
          name: iam.security.sessions.end,
        })
        .click()
      await page
        .getByRole('alertdialog')
        .getByRole('button', {
          exact: true,
          name: iam.security.sessions.end,
        })
        .click()

      await expect(page.getByText(iam.security.sessions.ended)).toBeVisible()
      await elsewhere.reload()
      await expect(signInHeading(elsewhere, brand.name)).toBeVisible()
      await elsewhere.close()
    },
  )

  test(
    'signs every other session out, and keeps this one',
    async ({ newPage, page, tenant }) => {
      const elsewhere = await newPage()

      await elsewhere.goto('/')
      await signIn(elsewhere, tenant)
      await expect(elsewhere.getByText(iam.home.empty.title)).toBeVisible()
      ${signedIn}

      const settings = await openAccountSettings(page, 'sessions')
      // The file's other tests signed the owner in too: what matters is that
      // other sessions exist before, and only this one after.
      const sessions = settings.getByRole('list', {
        name: iam.security.sessions.list,
      })
      const signOutOthers = settings.getByRole('button', {
        exact: true,
        name: iam.security.sessions.others,
      })

      await expect(signOutOthers).toBeEnabled()
      await expect
        .poll(() => sessions.getByRole('listitem').count())
        .toBeGreaterThan(1)

      await signOutOthers.click()
      await page
        .getByRole('alertdialog', {
          name: iam.security.sessions.othersTitle,
        })
        .getByRole('button', {
          exact: true,
          name: iam.security.sessions.others,
        })
        .click()

      await expect(sessions.getByRole('listitem')).toHaveCount(1)
      await expect(signOutOthers).toHaveAccessibleDescription(
        iam.security.sessions.alone,
      )
      await expect(signOutOthers).toBeDisabled()
      await elsewhere.close()
    },
  )

  test(
    'signs out from the account menu, and is sent to sign in again',
    async ({ page, tenant }) => {
      ${signedIn}

      await signOutFromAccountMenu(page)

      await expect(signInHeading(page, brand.name)).toBeVisible()
    },
  )
${KEEP_LAST_OWNER(signedIn)}${socialIdentityCase(context, signedIn, person)}`
    : ''
}})
`
}

/**
 * A number reserved for fiction (`+1 <area> 555-01XX`): no carrier assigns it,
 * so what the product sends there on a deployed stage reaches nobody.
 */
const FICTION_PHONE =
  "`+1${randomInt(212, 311)}55501${String(randomInt(100)).padStart(2, '0')}`"

/**
 * An address of the run, the only ones whose mailbox a test may read, and the
 * cleanup removes: the tenant's, with a label of its own after the run id.
 * The label replaces the tenant's, or the part before the `@` passes the 64
 * characters an address takes.
 */
const runAddress = (label: string) =>
  `tenant.email.replace(/(?<=-[\\da-f]{8})-.*(?=@)/u, \`-${label}-\${randomUUID().slice(0, 6)}\`)`

/** What a made-up invitee is drawn from: an address, or a number. */
function inviteeImport(context: WebE2eContext): string {
  const drawn =
    context.features?.has('invite_to_email') === false
      ? 'randomInt'
      : 'randomUUID'

  return `import { ${drawn} } from 'node:crypto'`
}

/** The invitation of a person, by a contact of the project, from the page's header to its second link. */
function inviteAndResend(context: WebE2eContext, tab: string): string {
  const byEmail = context.features?.has('invite_to_email') !== false
  const byLink = context.features?.has('invite_link') === true

  return `      ${
    byEmail
      ? `const contact = ${runAddress('invitee')}`
      : `const contact = ${FICTION_PHONE}`
  }

      await page
        .getByRole('button', {
          exact: true,
          name: iam.invitations.invite,
        })
        .first()
        .click()

      const dialog = page.getByRole('dialog', {
        name: iam.invitations.inviteTitle,
      })

      await dialog
        .getByLabel(iam.invitations.${byEmail ? 'email' : 'phone'}, {
          exact: true,
        })
        .fill(contact)
      await dialog
        .getByRole('combobox', {
          name: iam.invitations.role,
        })
        .click()
      // Any role will do.
      await page.getByRole('option').first().click()
      await dialog
        .getByRole('button', {
          exact: true,
          name: iam.invitations.send,
        })
        .click()
${
  byLink
    ? `
      const issued = page.getByRole('dialog', {
        name: iam.invitations.linkTitle,
      })

      await expect(
        issued.getByRole('button', {
          name: iam.invitations.copyLink,
        }),
      ).toBeVisible()
      await issued
        .getByRole('button', {
          name: iam.invitations.done,
        })
        .click()
`
    : ''
}
      await page
        .getByRole('tab', {
          name: new RegExp(${tab}, 'u'),
        })
        .click()
      await expect(page).toHaveURL(/tab=pending/u)
      await expect(
        page.getByRole('row', {
          name: contact,
        }),
      ).toBeVisible()

      await page
        .getByRole('button', {
          name: app.actions.optionsOf.replace('{name}', contact),
        })
        .click()
      await page
        .getByRole('menuitem', {
          name: iam.invitations.resend,
        })
        .click()
      await page
        .getByRole('alertdialog')
        .getByRole('button', {
          exact: true,
          name: iam.invitations.resend,
        })
        .click()
${
  byLink
    ? `      await expect(
        page.getByRole('button', {
          name: iam.invitations.copyLink,
        }),
      ).toBeVisible()
`
    : `      await expect(
        page.getByText(iam.invitations.resent.replace('{contact}', contact)),
      ).toBeVisible()
`
}
`
}

/** `routes/_app/settings/members.tsx`: the members, and the invitations still pending, as tabs. */
const CONSOLE_MEMBERS = (context: WebE2eContext) => `${productImports(context, {
  fromSignIn: 'signIn',
  node: inviteeImport(context),
})}

const { app, iam } = messages

test.describe('the owner of an organization, among its members', () => {
  test(
    "finds themselves among the organization's members, searching by their ${contactOf(context) === 'tenant.email' ? 'email' : 'phone'}",
    ${SMOKE}
    async ({ page, tenant }) => {
      ${signedInAt(
        '/settings/members',
        `page.getByRole('heading', {
          name: iam.members.title,
        })`,
      )}
      await expect(
        page.getByRole('row', {
          name: ${contactOf(context)},
        }),
      ).toBeVisible()
      await page
        .getByRole('textbox', {
          name: iam.members.search,
        })
        .fill(${contactOf(context)})
      await expect(page).toHaveURL(/search=/u)
      await expect(
        page.getByRole('row', {
          name: ${contactOf(context)},
        }),
      ).toBeVisible()
    },
  )

  test('finds no pending invitation in a new organization', async ({
    page,
    tenant,
  }) => {
    ${signedInAt(
      '/settings/members?tab=pending',
      `page.getByRole('heading', {
        name: iam.members.title,
      })`,
    )}
    await expect(page.getByText(iam.invitations.empty)).toBeVisible()
  })

  test(
    'invites a person from the header, finds them pending, and sends the invitation again after confirming',
    async ({ page, tenant }) => {
      ${signedInAt(
        '/settings/members',
        `page.getByRole('heading', {
          name: iam.members.title,
        })`,
      )}

${inviteAndResend(context, 'iam.members.pending')}    },
  )
})
`

/** `routes/_app/settings/roles.tsx`. */
const CONSOLE_ROLES = (context: WebE2eContext) => `${productImports(context)}

const { iam } = messages

test.describe('the owner of an organization, among its roles', () => {
  test('finds the roles the organization was born with', async ({
    page,
    tenant,
  }) => {
    ${signedInAt(
      '/settings/roles',
      `page.getByRole('heading', {
        name: iam.roles.title,
      })`,
    )}
    await expect(
      page.getByRole('table').getByRole('row').nth(1),
    ).toBeVisible()
  })
})
`

const OPERATOR_CHOICES = `await page.goto('/')
      await signInOperator(page, {
        label: 'operator-choices',
        run,
      })
      await expect(page.getByText(iam.home.empty.title)).toBeVisible()`

/** `routes/_app/index.tsx` of the backoffice: kept out without a platform role, at home with one. */
const BACKOFFICE_INDEX = (
  context: WebE2eContext,
) => `import { expect, signInOperator, test } from '@turystack/react-testing/e2e'

import messages from '${messagesImport(context)}'

import { brand } from '${context.scope}/brand'
import { signInHeading, signInRefused } from '${context.scope}/oauth-clients/e2e'

import { accountMenu, openAccountSettings } from './support/account'
${accountChoiceImports(context)}
const { app, iam } = messages

const components = componentMessages${memberAccess(context.baseLocale)}

test.describe('the home of the backoffice', () => {
  test(
    'keeps out a person outside the platform at the sign-in, before any session of the backoffice exists',
    ${SMOKE}
    async ({ page, tenant }) => {
      await page.goto('/')
      await signInRefused(page, tenant)

      await expect(page.getByText(iam.home.empty.title)).toHaveCount(0)
    },
  )

  test('welcomes an operator of the platform', async ({ page, run }) => {
    await page.goto('/')
    await signInOperator(page, {
      label: 'operator-home',
      run,
    })

    await expect(page.getByText(iam.home.empty.title)).toBeVisible()
    await expect(
      page.getByRole('button', {
        exact: true,
        name: app.nav.${hasCompany(context.features) ? 'organizations' : 'people'},
      }),
    ).toBeEnabled()
  })

  test('opens the operator’s own sessions from the account in the header', async ({
    page,
    run,
  }) => {
    await page.goto('/')

    await signInOperator(page, {
      label: 'operator-account',
      run,
    })

    await expect(page.getByText(iam.home.empty.title)).toBeVisible()

    const settings = await openAccountSettings(page, 'sessions')

    await expect(
      settings
        .getByRole('list', {
          name: iam.security.sessions.list,
        })
        .getByRole('listitem')
        .filter({
          hasText: iam.security.sessions.thisDevice,
        }),
    ).toHaveCount(1)
  })
${accountChoiceCases(context, OPERATOR_CHOICES, 'run')}${socialIdentityCase(context, OPERATOR_CHOICES, 'run')}
${photoCase(OPERATOR_CHOICES, 'run')}${DELETE_OWN_ACCOUNT}})
`

function operatorImports(context: WebE2eContext): string {
  return `import { expect, signInOperator, test } from '@turystack/react-testing/e2e'

import messages from '${messagesImport(context)}'

const { iam } = messages`
}

/**
 * The way back from a record to its list is the router's: the page marks the
 * document it loaded, and the mark is still there on the list — no document
 * load, so no white flash between the two.
 */
function backWithoutReload(spec: {
  collection: string
  identifier: string
  label: string
  list: string
}): string {
  return `  test('goes back to the list in the same document, without a reload', async ({
    page,
    run,
    tenant,
  }) => {
    await page.goto(\`/${spec.collection}/\${tenant.${spec.identifier}}\`)
    await signInOperator(page, {
      label: '${spec.label}',
      run,
    })

    const back = page.getByRole('link', {
      name: ${spec.list},
    })

    await expect(back).toBeVisible()
    await page.evaluate(() => {
      Object.assign(window, {
        documentMark: 'kept',
      })
    })
    await back.click()

    await expect(
      page.getByRole('heading', {
        name: ${spec.list},
      }),
    ).toBeVisible()
    expect(
      await page.evaluate(() => Reflect.get(window, 'documentMark')),
    ).toBe('kept')
  })`
}

/** Whether the backoffice creates the companies, their first owner entering by invitation. */
function foundsCompanies(context: WebE2eContext): boolean {
  return context.features?.has('company_invite_only') === true
}

/** What the case of a new company adds to an operator's: a drawn name, and the run's mailbox. */
function foundingImports(context: WebE2eContext): string {
  const byEmail = context.features?.has('invite_to_email') !== false

  return `import { ${byEmail ? 'randomUUID' : 'randomInt, randomUUID'} } from 'node:crypto'

import { expect, signInOperator, test } from '@turystack/react-testing/e2e'

import messages from '${messagesImport(context)}'

const { app, iam } = messages`
}

/** A company the operator creates, from the list's header to its owner's invitation, which opens on the sign-in site. */
function createAndInvite(context: WebE2eContext): string {
  const byEmail = context.features?.has('invite_to_email') !== false
  const byLink = context.features?.has('invite_link') === true
  const isSent = byEmail && context.features?.has('invite_email') === true

  return `
  test(
    'creates an organization, invites its first owner and withdraws the invitation, to invite another',
    async ({ page, run${byEmail ? ', tenant' : ''} }) => {
      const name = \`Acme \${randomUUID().slice(0, 8)}\`
      ${
        byEmail
          ? `const contact = ${runAddress('owner')}`
          : `const contact = ${FICTION_PHONE}`
      }

      await page.goto('/organizations')
      await signInOperator(page, {
        label: 'operator-founds',
        run,
      })
      await page
        .getByRole('button', {
          name: iam.organizations.new,
        })
        .click()

      const sheet = page.getByRole('dialog', {
        name: iam.organizations.new,
      })

      await sheet
        .getByLabel(iam.organizations.name, {
          exact: true,
        })
        .fill(name)
      await sheet
        .getByLabel(iam.invitations.${byEmail ? 'email' : 'phone'}, {
          exact: true,
        })
        .fill(contact)
      await sheet
        .getByRole('button', {
          name: iam.organizations.create,
        })
        .click()
${
  byLink
    ? `
      const issued = page.getByRole('dialog', {
        name: iam.invitations.linkTitle,
      })

      await expect(
        issued.getByRole('button', {
          name: iam.invitations.copyLink,
        }),
      ).toBeVisible()
      await issued
        .getByRole('button', {
          name: iam.invitations.done,
        })
        .click()
`
    : ''
}
      await page.getByLabel(iam.organizations.search).fill(name)
      await page
        .getByRole('row', {
          name,
        })
        .click()
      await page
        .getByRole('tab', {
          name: iam.organizations.invitations,
        })
        .click()
      await expect(page).toHaveURL(/tab=invitations/u)
      await expect(
        page.getByRole('row', {
          name: contact,
        }),
      ).toBeVisible()
${
  isSent
    ? `
      await expect
        .poll(() => run.lastMessage(contact, 'iam.invitation'))
        .toBeDefined()

      const sent = await run.lastMessage(contact, 'iam.invitation')
      const visitor = await page.context().newPage()

      await visitor.goto(String(sent?.link ?? ''))
      await expect(visitor.getByText(name).first()).toBeVisible()
      await visitor.close()
`
    : ''
}
      await page
        .getByRole('button', {
          name: app.actions.optionsOf.replace('{name}', contact),
        })
        .click()
      await page
        .getByRole('menuitem', {
          name: iam.invitations.revoke,
        })
        .click()
      await page
        .getByRole('alertdialog')
        .getByRole('button', {
          exact: true,
          name: iam.invitations.revoke,
        })
        .click()

      // Nobody joined and no invitation waits: another first owner may be invited.
      await expect(
        page.getByRole('button', {
          name: iam.organizations.inviteFirstOwner,
        }),
      ).toBeVisible()
    },
  )
`
}

/** `routes/_app/organizations/index.tsx`. */
const BACKOFFICE_ORGANIZATIONS = (
  context: WebE2eContext,
) => `${foundsCompanies(context) ? foundingImports(context) : operatorImports(context)}

test.describe('an operator of the platform, among its organizations', () => {
  test('finds an organization of the platform by its name', async ({
    page,
    run,
    tenant,
  }) => {
    await page.goto('/organizations')
    await signInOperator(page, {
      label: 'operator-organizations',
      run,
    })

    // Signed in once the list answers; only then does another address keep the session.
    await expect(
      page.getByRole('heading', {
        name: iam.organizations.title,
      }),
    ).toBeVisible()
    await page.goto(\`/organizations/\${tenant.organization_id}\`)

    const heading = page.getByRole('heading', {
      level: 1,
    })

    // The neutral title holds the place until the organization answers.
    await expect(heading).not.toHaveText('')
    await expect(heading).not.toHaveText(iam.organizations.detail)

    const name = (await heading.textContent()) ?? ''

    await page.goto('/organizations')
    await expect(
      page.getByRole('heading', {
        name: iam.organizations.title,
      }),
    ).toBeVisible()
    await page.getByLabel(iam.organizations.search).fill(name)

    await expect(
      page.getByRole('row', {
        name,
      }),
    ).toBeVisible()
  })
${foundsCompanies(context) ? createAndInvite(context) : ''}})
`

/** `routes/_app/organizations/$organizationId.tsx`. */
const BACKOFFICE_ORGANIZATION = (
  context: WebE2eContext,
) => `${operatorImports(context)}

test.describe('an operator of the platform, on an organization', () => {
  test('opens the organization on its situation, and finds its owner on the members tab', async ({
    page,
    run,
    tenant,
  }) => {
    await page.goto(\`/organizations/\${tenant.organization_id}\`)
    await signInOperator(page, {
      label: 'operator-organization',
      run,
    })

    await expect(page.getByText(iam.organizations.activeTitle)).toBeVisible()
    await page
      .getByRole('tab', {
        name: new RegExp(iam.organizations.members, 'u'),
      })
      .click()
    await expect(page).toHaveURL(/tab=members/u)
    await expect(page.getByText(${contactOf(context)})).toBeVisible()
  })

${backWithoutReload({
  collection: 'organizations',
  identifier: 'organization_id',
  label: 'operator-organization-back',
  list: 'iam.organizations.title',
})}
})
`

/** `routes/_app/customers/index.tsx`. */
const BACKOFFICE_CUSTOMERS = (
  context: WebE2eContext,
) => `${operatorImports(context)}

test.describe('an operator of the platform, among its customers', () => {
  test(
    'finds a customer by their ${contactOf(context) === 'tenant.email' ? 'email' : 'phone'}, with their organization',
    ${SMOKE}
    async ({ page, run, tenant }) => {
      await page.goto('/customers')
      await signInOperator(page, {
        label: 'operator-customers',
        run,
      })

      await expect(
        page.getByRole('heading', {
          name: iam.customers.title,
        }),
      ).toBeVisible()
      await page.getByLabel(iam.people.search).fill(${contactOf(context)})

      await expect(
        page.getByRole('row', {
          name: ${contactOf(context)},
        }),
      ).toBeVisible()
    },
  )

  test('manages the customers’ roles on their own tab', async ({ page, run }) => {
    await page.goto('/customers?tab=roles')
    await signInOperator(page, {
      label: 'operator-customer-roles',
      run,
    })

    await expect(
      page.getByRole('tab', {
        name: iam.customers.roles,
        selected: true,
      }),
    ).toBeVisible()
    await expect(page.getByText(iam.roles.standardRole).first()).toBeVisible()
  })
})
`

/** `routes/_app/customers/$userId.tsx`. */
const BACKOFFICE_CUSTOMER = (
  context: WebE2eContext,
) => `${operatorImports(context)}

test.describe('an operator of the platform, on a customer', () => {
  test('opens the person, and finds their organization among their memberships', async ({
    page,
    run,
    tenant,
  }) => {
    await page.goto(\`/customers/\${tenant.user_id}\`)
    await signInOperator(page, {
      label: 'operator-person',
      run,
    })

    await expect(page.getByText(${contactOf(context)}).first()).toBeVisible()
    await expect(page.getByText(iam.people.memberships).first()).toBeVisible()
  })

  test('reads when things happened as a distance, the exact instant on hover', async ({
    page,
    run,
    tenant,
  }) => {
    await page.goto(\`/customers/\${tenant.user_id}\`)
    await signInOperator(page, {
      label: 'operator-person-moments',
      run,
    })

    const moment = page.locator('[data-variant="timestamp"] time[datetime]').first()

    await expect(moment).toBeVisible()
    await expect(moment).not.toHaveText(/\\d{2}\\/\\d{2}\\/\\d{4}/u)
    await moment.hover()
    await expect(page.getByRole('tooltip')).toBeVisible()
  })

${backWithoutReload({
  collection: 'customers',
  identifier: 'user_id',
  label: 'operator-person-back',
  list: 'iam.customers.title',
})}
})
`

/** The invitation of a person to the team, from the page's header to its second link: the title and the tab are the page's own words. */
const inviteToTheTeam = (
  context: WebE2eContext,
  title: string,
  tab: string,
) => `  test(
    'invites a person from the header, finds them pending, and sends the invitation again after confirming',
    async ({ page, run${context.features?.has('invite_to_email') === false ? '' : ', tenant'} }) => {
      await page.goto('/team')
      await signInOperator(page, {
        label: 'operator-invites',
        run,
      })
      await expect(
        page.getByRole('heading', {
          name: ${title},
        }),
      ).toBeVisible()

${inviteAndResend(context, tab)}    },
  )`

/** `routes/_app/team/index.tsx`. */
const BACKOFFICE_TEAM = (context: WebE2eContext) => `${inviteeImport(context)}

import { expect, signInOperator, test } from '@turystack/react-testing/e2e'

import messages from '${messagesImport(context)}'

const { app, iam } = messages

test.describe('an operator of the platform, among its team', () => {
  test('finds themselves in the team, and the team’s roles on their tab', async ({
    page,
    run,
  }) => {
    await page.goto('/team')
    await signInOperator(page, {
      label: 'operator-team',
      run,
    })

    await expect(
      page.getByRole('heading', {
        name: iam.team.title,
      }),
    ).toBeVisible()
    await expect(page.getByRole('row').nth(1)).toBeVisible()

    await page
      .getByRole('tab', {
        name: iam.team.roles,
      })
      .click()

    await expect(page).toHaveURL(/tab=roles/u)
  })

${inviteToTheTeam(context, 'iam.team.title', 'iam.team.invitations')}
})
`

/** `routes/_app/team/$userId.tsx`. */
const BACKOFFICE_TEAM_MEMBER = (context: WebE2eContext) => `${operatorImports(
  context,
)}

test.describe('an operator of the platform, on a person of the team', () => {
  test('opens a person of the team, and leads back to it', async ({
    page,
    run,
  }) => {
    await page.goto('/team')
    const { userId } = await signInOperator(page, {
      label: 'operator-team-member',
      run,
    })

    await expect(
      page.getByRole('heading', {
        name: iam.team.title,
      }),
    ).toBeVisible()

    await page.goto(\`/team/\${userId}\`)

    await expect(
      page.getByRole('link', {
        name: iam.team.title,
      }),
    ).toBeVisible()
  })
})
`

/** The account the team opens for a customer, from the page's header to the row. */
const registerCustomer = (context: WebE2eContext) => {
  const contacts = [
    ...(context.features?.has('email_required')
      ? [
          `      await dialog
        .getByLabel(iam.people.newCustomer.email, {
          exact: true,
        })
        .fill(${runAddress('customer')})
`,
        ]
      : []),
    ...(context.features?.has('phone_required')
      ? [
          `      await dialog
        .getByLabel(iam.people.newCustomer.phone.label, {
          exact: true,
        })
        .fill(${FICTION_PHONE})
`,
        ]
      : []),
  ].join('')

  return `
  test(
    'registers a customer from the header, and finds them in the list',
    async ({ page, run${
      context.features?.has('email_required') ? ', tenant' : ''
    } }) => {
      // A person's name takes letters only.
      const name = \`Ana \${Array.from(
        {
          length: 8,
        },
        () => String.fromCharCode(97 + randomInt(26)),
      ).join('')}\`

      await page.goto('/users')
      await signInOperator(page, {
        label: 'operator-registers',
        run,
      })
      await page
        .getByRole('button', {
          exact: true,
          name: iam.people.newCustomer.action,
        })
        .click()

      const dialog = page.getByRole('dialog', {
        name: iam.people.newCustomer.title,
      })

      await dialog
        .getByLabel(iam.people.newCustomer.name, {
          exact: true,
        })
        .fill(name)
${contacts}      await dialog
        .getByRole('button', {
          exact: true,
          name: iam.people.newCustomer.submit,
        })
        .click()

      await expect(dialog).toBeHidden()
      await page.getByLabel(iam.people.search).fill(name)
      await expect(
        page.getByRole('row', {
          name: new RegExp(name, 'u'),
        }),
      ).toBeVisible()
    },
  )
`
}

/** `routes/_app/users/index.tsx`, where the roles belong to the person. */
const BACKOFFICE_PEOPLE = (context: WebE2eContext) => `${
  context.features?.has('customer_by_team')
    ? `import { randomInt${context.features.has('email_required') ? ', randomUUID' : ''} } from 'node:crypto'

import { expect, signInOperator, test } from '@turystack/react-testing/e2e'

import messages from '${messagesImport(context)}'

const { iam } = messages`
    : operatorImports(context)
}

test.describe('an operator of the platform, among its people', () => {
  test(
    'finds a person by their ${contactOf(context) === 'tenant.email' ? 'email' : 'phone'}',
    ${SMOKE}
    async ({ page, run, tenant }) => {
      await page.goto('/users')
      await signInOperator(page, {
        label: 'operator-people',
        run,
      })

      await expect(
        page.getByRole('heading', {
          name: iam.people.title,
        }),
      ).toBeVisible()
      await page.getByLabel(iam.people.search).fill(${contactOf(context)})

      await expect(
        page.getByRole('row', {
          name: ${contactOf(context)},
        }),
      ).toBeVisible()
    },
  )
${context.features?.has('customer_by_team') ? registerCustomer(context) : ''}})
`

/** `routes/_app/users/$userId.tsx`. */
const BACKOFFICE_PERSON = (
  context: WebE2eContext,
) => `${operatorImports(context)}

test.describe('an operator of the platform, on a person', () => {
  test('opens the person on their contact and their account', async ({
    page,
    run,
    tenant,
  }) => {
    await page.goto(\`/users/\${tenant.user_id}\`)
    await signInOperator(page, {
      label: 'operator-person',
      run,
    })

    await expect(page.getByText(${contactOf(context)}).first()).toBeVisible()
    await expect(page.getByText(iam.people.contact).first()).toBeVisible()
  })

${backWithoutReload({
  collection: 'users',
  identifier: 'user_id',
  label: 'operator-person-back',
  list: 'iam.people.title',
})}
})
`

/** `routes/_app/team.tsx`: the team, and the invitations still pending, as tabs. */
const BACKOFFICE_MEMBERS = (
  context: WebE2eContext,
) => `${inviteeImport(context)}

import { expect, signInOperator, test } from '@turystack/react-testing/e2e'

import messages from '${messagesImport(context)}'

const { app, iam } = messages

test.describe('an operator of the platform, among its team', () => {
  test(
    'finds themselves in the team',
    ${SMOKE}
    async ({ page, run }) => {
      await page.goto('/team')
      await signInOperator(page, {
        label: 'operator-team',
        run,
      })

      await expect(
        page.getByRole('heading', {
          name: iam.members.title,
        }),
      ).toBeVisible()
      await expect(page.getByRole('row').nth(1)).toBeVisible()
    },
  )

${inviteToTheTeam(context, 'iam.members.title', 'iam.members.pending')}
})
`

/** The operator's name as the page shows it: the catalogue's word, or the row's own where texts are kept per language. */
function operatorNameOf(context: WebE2eContext): string {
  return context.features?.has('localized_content')
    ? `'${SHIPPED_ROLES_COPY.operator.name[context.baseLocale]}'`
    : 'iam.shippedRoles.operator.name'
}

/** `routes/_app/roles.tsx`. */
const BACKOFFICE_ROLES = (context: WebE2eContext) => `${operatorImports(
  context,
)}

test.describe('an operator of the platform, among its roles', () => {
  test('finds the roles the product ships', async ({ page, run }) => {
    await page.goto('/roles')
    await signInOperator(page, {
      label: 'operator-roles',
      run,
    })

    await expect(
      page.getByRole('heading', {
        name: iam.roles.title,
      }),
    ).toBeVisible()
    await expect(
      page.getByRole('table').getByText(${operatorNameOf(context)}).first(),
    ).toBeVisible()
  })
})
`

/** The page read, and a filter of it kept in the address: its rows come from the worker, whenever it runs. */
const HISTORY_STEPS = `    await page
      .getByRole('button', {
        name: audit.period,
      })
      .click()
    await page
      .getByRole('radio', {
        name: audit.periods.week,
      })
      .click()

    await expect(page).toHaveURL(/occurred_at=/u)`

/** `routes/_app/history.tsx` of the console. */
const CONSOLE_HISTORY = (context: WebE2eContext) => `${productImports(context)}
const { audit } = messages

test.describe('the owner of an organization, in its history', () => {
  test('opens the history, and keeps the period chosen in the address', async ({
    page,
    tenant,
  }) => {
    ${signedInAt(
      '/history',
      `page.getByRole('heading', {
        name: audit.title,
      })`,
    )}
${HISTORY_STEPS}
  })
})
`

/** `routes/_app/history.tsx` of the backoffice. */
const BACKOFFICE_HISTORY = (
  context: WebE2eContext,
) => `import { expect, signInOperator, test } from '@turystack/react-testing/e2e'

import messages from '${messagesImport(context)}'

const { audit } = messages

test.describe('an operator of the platform, in its history', () => {
  test('opens the history, and keeps the period chosen in the address', async ({
    page,
    run,
  }) => {
    await page.goto('/history')
    await signInOperator(page, {
      label: 'operator-history',
      run,
    })

    await expect(
      page.getByRole('heading', {
        name: audit.title,
      }),
    ).toBeVisible()
${HISTORY_STEPS}
  })
})
`

/** The page read, and its filter kept in the address: a notice comes from the worker, whenever it runs. */
const NOTIFICATION_STEPS = `    await page
      .getByRole('radio', {
        name: notifications.statusUnread,
      })
      .click()

    await expect(page).toHaveURL(/unread_only=true/u)`

const NOTIFICATION_HEADING = `page.getByRole('heading', {
        level: 1,
        name: notification.title,
      })`

/** `routes/_app/notifications.tsx` of the product's app. */
const PRODUCT_NOTIFICATIONS = (
  context: WebE2eContext,
) => `import { componentMessages } from '@turystack/react-i18n'
${productImports(context)}
const { notification } = messages
const { notifications } = componentMessages${context.baseLocale.includes('-') ? `['${context.baseLocale}']` : `.${context.baseLocale}`}

test.describe('a person signed in, in their notices', () => {
  test('opens the notices, and keeps the unread filter in the address', async ({
    page,
    tenant,
  }) => {
    ${signedInAt('/notifications', NOTIFICATION_HEADING)}
${NOTIFICATION_STEPS}
  })
})
`

/** `routes/_app/notifications.tsx` of the backoffice. */
const BACKOFFICE_NOTIFICATIONS = (
  context: WebE2eContext,
) => `import { componentMessages } from '@turystack/react-i18n'
import { expect, signInOperator, test } from '@turystack/react-testing/e2e'

import messages from '${messagesImport(context)}'

const { notification } = messages
const { notifications } = componentMessages${context.baseLocale.includes('-') ? `['${context.baseLocale}']` : `.${context.baseLocale}`}

test.describe('an operator of the platform, in their notices', () => {
  test('opens the notices, and keeps the unread filter in the address', async ({
    page,
    run,
  }) => {
    await page.goto('/notifications')
    await signInOperator(page, {
      label: 'operator-notifications',
      run,
    })

    await expect(
      ${NOTIFICATION_HEADING},
    ).toBeVisible()
${NOTIFICATION_STEPS}
  })
})
`

/**
 * The suite's files: the config, one file per page route — the sign-in app
 * proves the sign-in and each of its doors; a product app signs in through it
 * and proves its own pages — and the product app's shared reach into the
 * account (`e2e/support/account.ts`).
 */
export function generateWebE2eFiles(context: WebE2eContext): GeneratedFiles {
  const files: GeneratedFiles = {
    'playwright.config.ts': renderConfig(context),
  }

  if (context.kind === 'auth') {
    const has = (feature: Feature) => context.features?.has(feature) === true

    if (hasPassword(context) && has('sign_in_code')) {
      files['e2e/code.e2e.test.ts'] = AUTH_CODE(context)
    }

    if (hasPassword(context)) {
      files['e2e/forgot-password.e2e.test.ts'] = AUTH_FORGOT_PASSWORD(context)
    }

    files['e2e/index.e2e.test.ts'] = AUTH_INDEX(context)
    files['e2e/invitation.e2e.test.ts'] = AUTH_INVITATION(context)

    if (hasCompany(context.features)) {
      files['e2e/organization.e2e.test.ts'] = AUTH_ORGANIZATION(context)
    }

    if (has('sign_up_form')) {
      files['e2e/sign-up.e2e.test.ts'] = hasCompany(context.features)
        ? AUTH_SIGN_UP(context)
        : AUTH_SIGN_UP_CLOSED(context)
    }

    if (has('sign_in_redirect')) {
      files['e2e/social-callback.e2e.test.ts'] = AUTH_SOCIAL_CALLBACK(context)
    }

    return files
  }

  files['e2e/support/account.ts'] = renderAccountSupport(context)

  const readsHistory = hasHistory(context.audience, context.features)
  const holdsInbox =
    hasNotices(context.audience, context.features) &&
    context.features?.has('notice_in_app') !== false

  if (holdsInbox) {
    files['e2e/notifications.e2e.test.ts'] =
      context.audience === 'backoffice'
        ? BACKOFFICE_NOTIFICATIONS(context)
        : PRODUCT_NOTIFICATIONS(context)
  }

  if (context.audience === 'backoffice') {
    files['e2e/index.e2e.test.ts'] = BACKOFFICE_INDEX(context)

    if (readsHistory) {
      files['e2e/history.e2e.test.ts'] = BACKOFFICE_HISTORY(context)
    }

    if (!hasCompany(context.features)) {
      files['e2e/roles.e2e.test.ts'] = BACKOFFICE_ROLES(context)
      files['e2e/team.e2e.test.ts'] = BACKOFFICE_MEMBERS(context)
      files['e2e/users/index.e2e.test.ts'] = BACKOFFICE_PEOPLE(context)
      files['e2e/users/$userId.e2e.test.ts'] = BACKOFFICE_PERSON(context)

      return files
    }

    files['e2e/organizations/index.e2e.test.ts'] =
      BACKOFFICE_ORGANIZATIONS(context)
    files['e2e/organizations/$organizationId.e2e.test.ts'] =
      BACKOFFICE_ORGANIZATION(context)
    files['e2e/customers/index.e2e.test.ts'] = BACKOFFICE_CUSTOMERS(context)
    files['e2e/customers/$userId.e2e.test.ts'] = BACKOFFICE_CUSTOMER(context)
    files['e2e/team/index.e2e.test.ts'] = BACKOFFICE_TEAM(context)
    files['e2e/team/$userId.e2e.test.ts'] = BACKOFFICE_TEAM_MEMBER(context)

    return files
  }

  files['e2e/index.e2e.test.ts'] = productIndex(context)

  if (context.audience === 'console') {
    if (readsHistory) {
      files['e2e/history.e2e.test.ts'] = CONSOLE_HISTORY(context)
    }

    files['e2e/settings/members.e2e.test.ts'] = CONSOLE_MEMBERS(context)
    files['e2e/settings/roles.e2e.test.ts'] = CONSOLE_ROLES(context)
  }

  return files
}
