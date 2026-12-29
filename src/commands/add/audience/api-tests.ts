import type { GeneratedFiles } from '../../../workspace/fs.js'
import { pascalCase } from '../../../workspace/names.js'
import type { Features } from '../../create/questions/features.js'
import type { AppDetail } from '../../create/questions/types.js'
import type { AudienceCallers } from '../../create/templates/api.js'
import { contactTokensOf } from '../../create/templates/template-sources.js'

// turystack-proof:pattern-data — this file emits an API's E2E suite as source text.

/** The audience whose people the platform's own apps share. */
export const PLATFORM_AUDIENCE = 'backoffice'

/** The scenarios of the sign-in that only a native client can reproduce. */
export const NATIVE_SCENARIOS = [
  '@auth.createTransaction:default',
  '@auth.refreshSession:default',
] as const

type ApiTestsContext = {
  audience: string
  detail: AppDetail
  features: Features
  /** The app's own client, when there is one. */
  nativeClient: string | undefined
}

function entryName(client: string): string {
  return `enter${pascalCase(client)}`
}

/**
 * With no password to type, the harness signs the person in to a client that
 * answers in cookies; an app is answered with tokens, so there the person
 * signs in with the code its contact received.
 */
function renderPasswordlessEntries({
  audience,
  detail,
  features,
  nativeClient,
}: ApiTestsContext): string {
  const tokens = contactTokensOf(features)
  const contact = `person.${tokens.__CODE_SIGN_IN_CONTACT__}`
  const byCode = nativeClient !== undefined && features.has('sign_in_code')
  const transaction = features.has('sign_up_code')
    ? ', started.body.transaction_id'
    : ''
  const site = `
/** The person, signed in through the ${audience} site: a session of another client answers 401 there. */
export function ${entryName(audience)}(person: Session): Promise<Session> {
  return signIn(person, '${audience}')
}
`
  const handedApp = `
/** The person, signed in to the app. */
export function ${entryName(nativeClient ?? audience)}(person: Session): Promise<Session> {
  return signIn(person, '${nativeClient}')
}
`
  const app = byCode
    ? `
/** The person, signed in on the app's own screens: it is answered with the tokens. */
export async function ${entryName(nativeClient)}(person: Session): Promise<Session> {
  const started = await apiClient()
    .post('/api/v1/auth/transactions')
    .send({
      client_id: '${nativeClient}',
    })
    .expect(201)
  const signedIn = await apiClient()
    .post('/api/v1/auth/sign-in-with-code')
    .send({
      code: await codeSentTo(${contact}, 'sign_in'${transaction}),
      ${tokens.__IDENTIFIER__}: ${contact},
      transaction_id: started.body.transaction_id,
    })
    .expect(200)
  const { access_token, refresh_token } = signedIn.body.next_action

  return {
    ...person,
    access_token,
    refresh_token,
  }
}
`
    : handedApp
  const isWeb = detail.platform !== 'native'
  const helpers = [
    ...(byCode
      ? [
          'codeSentTo',
        ]
      : []),
    'type Session',
    ...(isWeb || !byCode
      ? [
          'signIn',
        ]
      : []),
  ]

  return `${byCode ? "import { apiClient } from '@turystack/nestjs-testing/e2e'\n\n" : ''}import { ${helpers.join(', ')} } from './harness.js'
${isWeb ? site : ''}${nativeClient ? app : ''}`
}

function renderEntries({
  audience,
  detail,
  features,
  nativeClient,
}: ApiTestsContext): string {
  if (!features.has('sign_in_password')) {
    return renderPasswordlessEntries({
      audience,
      detail,
      features,
      nativeClient,
    })
  }

  const tokens = contactTokensOf(features)
  const signInWith = `${tokens.__IDENTIFIER__}: person.${tokens.__SIGN_IN_CONTACT__}`
  const isWeb = detail.platform !== 'native'
  const site = `
/** The person, signed in through the ${audience} site: a session of another client answers 401 there. */
export async function ${entryName(audience)}(person: Session): Promise<Session> {
  const flow = await authorize('${audience}')
  const signedIn = await apiClient()
    .post('/api/v1/auth/sign-in')
    .send({
      ${signInWith},
      password: person.password,
      transaction_id: flow.transactionId,
    })
    .expect(200)

  return {
    ...person,
    ...(await flow.exchangeSession(signedIn.body.next_action.url)),
  }
}
`
  const app = nativeClient
    ? `
/** The person, signed in on the app's own screens: it is answered with the tokens. */
export async function ${entryName(nativeClient)}(person: Session): Promise<Session> {
  const started = await apiClient()
    .post('/api/v1/auth/transactions')
    .send({
      client_id: '${nativeClient}',
    })
    .expect(201)
  const signedIn = await apiClient()
    .post('/api/v1/auth/sign-in')
    .send({
      ${signInWith},
      password: person.password,
      transaction_id: started.body.transaction_id,
    })
    .expect(200)
  const { access_token, refresh_token } = signedIn.body.next_action

  return {
    ...person,
    access_token,
    refresh_token,
  }
}
`
    : ''

  return `import { apiClient } from '@turystack/nestjs-testing/e2e'

import { ${isWeb ? 'authorize, ' : ''}type Session } from './harness.js'
${isWeb ? site : ''}${app}`
}

function renderSiteSessionCase(
  { audience, nativeClient }: ApiTestsContext,
  person: string,
): string {
  const cookies = [
    audience,
    ...(nativeClient
      ? [
          nativeClient,
        ]
      : []),
  ].flatMap((client) => [
    `      expect.stringMatching(/^session_${client}=;.*Max-Age=0/u),`,
    `      expect.stringMatching(/^refresh_${client}=;.*Max-Age=0/u),`,
  ])

  return `  it('revokes the session and expires its cookies: it refreshes before and is refused after @${audience}.signOut:default', async () => {
    const session = await ${entryName(audience)}(await ${person}())
    const cookie = \`refresh_${audience}=\${session.refresh_token}\`
    const refresh = () =>
      requestAs(
        undefined,
        'auth',
        'POST',
        'refresh?client_id=${audience}',
      ).set('Cookie', cookie)

    await refresh().expect(200)

    const signedOut = await requestAs(
      undefined,
      '${audience}',
      'POST',
      'session:sign-out',
    )
      .set('Cookie', cookie)
      .expect(204)

    expect(setCookies(signedOut)).toEqual([
${cookies.join('\n')}
    ])
    await refresh().expect(401)
  })
`
}

function renderNativeSessionCase(
  audience: string,
  client: string,
  person: string,
): string {
  return `  it('signs the app in on its own screens, renews its session, and refuses it after the sign-out ${[
    ...NATIVE_SCENARIOS,
    `@${audience}.signOut:default`,
  ].join(' ')}', async () => {
    const session = await ${entryName(client)}(await ${person}())
    const renew = (refresh_token: string) =>
      requestAs(undefined, 'auth', 'POST', 'session:refresh').send({
        client_id: '${client}',
        refresh_token,
      })
    const renewed = await renew(session.refresh_token).expect(200)

    await requestAs(
      renewed.body,
      '${audience}',
      'POST',
      'session:sign-out',
    ).expect(204)

    const refused = await renew(renewed.body.refresh_token).expect(401)

    expect(refused.body.code).toBe('oauth.invalid_grant')
  })
`
}

function renderSessionTest(context: ApiTestsContext): string {
  const { audience, detail, nativeClient } = context
  const isWeb = detail.platform !== 'native'
  const person = detail.people === 'platform' ? 'operator' : 'signUp'
  const entries = [
    ...(isWeb
      ? [
          entryName(audience),
        ]
      : []),
    ...(nativeClient
      ? [
          entryName(nativeClient),
        ]
      : []),
  ]
  const helpers = [
    person,
    'requestAs',
    ...(isWeb
      ? [
          'setCookies',
        ]
      : []),
  ].sort()
  const cases = [
    ...(isWeb
      ? [
          renderSiteSessionCase(context, person),
        ]
      : []),
    ...(nativeClient
      ? [
          renderNativeSessionCase(audience, nativeClient, person),
        ]
      : []),
  ]

  return `import { describe, expect, it } from 'vitest'

import { ${entries.join(', ')} } from '../../support/${audience}-entry.js'
import { ${helpers.join(', ')} } from '../../support/harness.js'

describe('${audience} sign-out (e2e)', () => {
${cases.join('\n')}})
`
}

/**
 * Who calls an added audience. A session reaches only the audiences that name
 * its client, so each person made by the harness — through the console or the
 * backoffice — signs in to this one first; one who did not is of another app.
 */
export function audienceCallers({
  audience,
  detail,
  nativeClient,
}: ApiTestsContext): AudienceCallers {
  const entry = entryName(
    detail.platform === 'native' && nativeClient ? nativeClient : audience,
  )
  const isPlatform = detail.people === 'platform'
  const person = isPlatform ? 'operator' : 'signUp'
  const withoutKeys = isPlatform ? 'operatorWithoutKeys' : 'withoutKeys'
  const helpers = [
    'signUp',
    withoutKeys,
  ].sort()

  return {
    holder: `${entry}(await ${person}())`,
    imports: {
      access: `import { ${entry} } from '../support/${audience}-entry.js'
import { ${helpers.join(', ')} } from '../support/harness.js'`,
      profile: `import { ${entry} } from '../../support/${audience}-entry.js'
import { ${isPlatform ? 'operator, requestAs' : 'requestAs, signUp'} } from '../../support/harness.js'`,
    },
    other_app: 'signUp()',
    without_keys: `${entry}(await ${withoutKeys}())`,
  }
}

/** The audience's sign-out, end to end, and how a person of the suite signs in to it. */
export function audienceE2e(context: ApiTestsContext): GeneratedFiles {
  return {
    [`e2e/${context.audience}/iam/session.e2e.test.ts`]:
      renderSessionTest(context),
    [`e2e/support/${context.audience}-entry.ts`]: renderEntries(context),
  }
}
