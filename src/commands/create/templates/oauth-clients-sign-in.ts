import type { GeneratedFiles } from '../../../workspace/fs.js'
import type { SupportedLocale } from '../../../workspace/locales.js'
import type { Features } from '../questions/features.js'
import { signInContactOf } from './contact-copy.js'
import {
  localeIdentifier,
  renderNamespaceFile,
  signInScreenMessages,
} from './i18n.js'

// turystack-proof:pattern-data — this file emits a package's source as text.

/**
 * The sign-in screen's words and the way a test signs in on it, in
 * `packages/oauth-clients` — the package every app already takes the sign-in
 * flow from. The sign-in app's catalogue reads the words from here
 * (`<scope>/oauth-clients/i18n`), and every app's E2E suite signs a person in
 * with them (`<scope>/oauth-clients/e2e`): one owner, so no app imports
 * another app's catalogue (`STR-11`).
 */

export type SignInFilesContext = {
  baseLocale: SupportedLocale
  features: Features
  locales: readonly SupportedLocale[]
}

function renderIndex(context: SignInFilesContext): string {
  const locales = [
    ...context.locales,
  ].sort()
  const imports = locales
    .map(
      (locale) =>
        `import ${localeIdentifier(locale)} from './${locale}/sign-in/index.js'`,
    )
    .join('\n')
  const entries = locales
    .map((locale) => localeIdentifier(locale))
    .sort()
    .map((identifier) => `  ${identifier},`)
    .join('\n')

  return `${imports}

/** The locale every other locale's words are typed against. */
export const baseLocale = '${context.baseLocale}'

/**
 * The sign-in screen's words, by locale: the sign-in app's catalogue reads
 * them as \`iam.signIn\`, and the E2E suites sign a person in with them.
 */
export const signInMessages = {
${entries}
}
`
}

const SIGN_IN_HEADING = `/**
 * The sign-in screen, as a person finds it: its heading, the title's
 * \`{brand}\` filled with the brand's name the caller reads from the brand
 * package, as the screen does.
 */
export function signInHeading(page: Page, brandName: string) {
  return page.getByRole('heading', {
    name: signInWords.title.replace('{brand}', brandName),
  })
}
`

const REFUSED_SIGN_IN_DOC = `/**
 * The tenant's owner, refused by an application that does not serve them:
 * the sign-in says their account has no access to it, and no code is sent back.
 */`

const REFUSED_SIGN_IN = `${REFUSED_SIGN_IN_DOC}
export async function signInRefused(
  page: Page,
  tenant: TestTenant,
): Promise<void> {
  await submitSignIn(page, tenant, String(tenant.owner_password))
  await page
    .getByRole('alert')
    .filter({
      hasText: signInWords.noAccess,
    })
    .waitFor()
}
`

const REFUSED_HANDED_SIGN_IN = `${REFUSED_SIGN_IN_DOC}
export async function signInRefused(
  page: Page,
  tenant: TestTenant,
): Promise<void> {
  try {
    await signIn(page, tenant)
  } catch (error) {
    if (error instanceof TestAudienceRequestError && error.status === 403) {
      return
    }

    throw error
  }

  throw new Error(\`\${tenant.email} signed in to an application that does not serve them\`)
}
`

/**
 * The sign-in of a project with no password: a test types none, so the test
 * audience completes the authorization, as it does for an operator.
 */
function renderHandedSignIn(context: SignInFilesContext): string {
  return `import type { Page } from '@playwright/test'

import {
  readStageTarget,
  TestAudienceClient,
  TestAudienceRequestError,
  type TestTenant,
} from '@turystack/react-testing/e2e'

import { signInMessages } from '@/i18n/index.js'

/** The words the browser reads: the base locale's, the locale it asks for. */
const signInWords = signInMessages.${localeIdentifier(context.baseLocale)}

/** An address of a run names it, and the label the person was created with. */
const RUN_ADDRESS = /(e2e-\\d{12}-[0-9a-f]{8})-(.+)@/u

/**
 * The tenant's owner, signed in: the browser was sent to the sign-in app with
 * an authorization in progress, the test audience completes it for the person,
 * and the browser follows it back with the code. What the app shows next is
 * the caller's to await. The same path on every target.
 */
export async function signIn(page: Page, tenant: TestTenant): Promise<void> {
  await page.waitForURL((url) => url.searchParams.has('transaction_id'), {
    waitUntil: 'commit',
  })

  const [, runId, label] = RUN_ADDRESS.exec(tenant.email) ?? []

  if (runId === undefined || label === undefined) {
    throw new Error(\`\${tenant.email} is no address of a run\`)
  }

  const handed = await new TestAudienceClient(
    readStageTarget(),
  ).request<TestTenant>('POST', \`/runs/\${runId}/tenants\`, {
    label,
    transaction_id: new URL(page.url()).searchParams.get('transaction_id'),
  })

  if (typeof handed.redirect_to !== 'string') {
    throw new Error('the test audience completed no authorization')
  }

  await page.goto(handed.redirect_to, {
    waitUntil: 'commit',
  })
}

${REFUSED_HANDED_SIGN_IN}
${SIGN_IN_HEADING}`
}

function renderSignIn(context: SignInFilesContext): string {
  if (!context.features.has('sign_in_password')) {
    return renderHandedSignIn(context)
  }

  const contact = signInContactOf(context.features)
  const byPhone = contact === 'phone'
  const words = context.features.has('phone_proof')
    ? `identifier.${contact}`
    : contact

  return `import type { Page } from '@playwright/test'

import type { TestTenant } from '@turystack/react-testing/e2e'

import { signInMessages } from '@/i18n/index.js'

/** The words the browser reads: the base locale's, the locale it asks for. */
const signInWords = signInMessages.${localeIdentifier(context.baseLocale)}

/**
 * The tenant's owner, signed in the way a person is: on the sign-in app's
 * screen the browser was sent to, with the ${contact} and the password, until the
 * browser leaves it with the code — only that: what the app shows next is
 * the caller's to await, by its effect, never by the page's \`load\`. The same
 * path on every target.
 */
export async function signIn(
  page: Page,
  tenant: TestTenant,
  password = String(tenant.owner_password),
): Promise<void> {
  const signInOrigin = new URL(page.url()).origin

  await submitSignIn(page, tenant, password)
  await page.waitForURL((url) => url.origin !== signInOrigin, {
    waitUntil: 'commit',
  })
}

async function submitSignIn(
  page: Page,
  tenant: TestTenant,
  password: string,
): Promise<void> {
  await page
    .getByLabel(signInWords.${words}.label, {
      exact: true,
    })
    .fill(${byPhone ? 'String(tenant.phone)' : 'tenant.email'})
  await page
    .getByLabel(signInWords.password.label, {
      exact: true,
    })
    .fill(password)
  await page
    .getByRole('button', {
      exact: true,
      name: signInWords.submit,
    })
    .click()
}

${REFUSED_SIGN_IN}
${SIGN_IN_HEADING}`
}

const E2E_INDEX = `export { signIn, signInHeading, signInRefused } from '@/e2e/sign-in.js'
`

/** The words, by locale, and the E2E side: the sign-in. */
export function generateSignInFiles(
  context: SignInFilesContext,
): GeneratedFiles {
  const files: GeneratedFiles = {
    'src/e2e/index.ts': E2E_INDEX,
    'src/e2e/sign-in.ts': renderSignIn(context),
    'src/i18n/index.ts': renderIndex(context),
  }

  for (const locale of context.locales) {
    files[`src/i18n/${locale}/sign-in/index.ts`] = renderNamespaceFile({
      baseLocale: context.baseLocale,
      locale,
      messages: signInScreenMessages(locale, context.features),
      namespace: 'sign-in',
    })
  }

  return files
}
