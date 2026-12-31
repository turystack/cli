import { createHash, randomBytes, randomUUID } from 'node:crypto'

import { assert } from 'vitest'

import {
  type ApiResponse,
  apiClient,
  cookiesOf,
  eventually,
// turystack:if !sign_in_password
  TestAudienceClient,
  TestAudienceRequestError,
// turystack:end
// turystack:if notice_email && email_required
  type TestMessage,
// turystack:end
// turystack:if phone_required
  testPhoneOf,
// turystack:end
  type TestRunClient,
  testRun,
  testTarget,
} from '@turystack/nestjs-testing/e2e'

import { clientRedirectUri } from '__SCOPE__/oauth-clients'

// turystack:if sign_in_password
import { PASSWORD } from './harness.constants.js'
// turystack:end
// turystack:if notice_email && email_required
import { NOTICE_SUBJECTS } from './notice-subjects.constants.js'
// turystack:end

// turystack:if sign_in_password
export { cookiesOf, PASSWORD }
// turystack:else
export { cookiesOf }
// turystack:end

export type Session = {
  access_token: string
// turystack:if email_required
  email: string
// turystack:end
// turystack:if sign_in_password
  password?: string
// turystack:else
  /** The run's address of the person: the test audience signs them in again by it. */
  address: string
// turystack:end
// turystack:if phone_required
  phone: string
// turystack:end
  refresh_token: string
  user_id: string
}

// turystack:if !sign_in_password
/** The address of a person of a run: its id, then what the run calls them. */
const RUN_ADDRESS = /(e2e-\d{12}-[0-9a-f]{8})-(.+)@/u

// turystack:end
type Operator = Session & {
  label: string
}

/** A new address of the run: what the product creates there is the run's. */
export function uniqueEmail(): string {
  return testRun().address(`person-${randomUUID().slice(0, 8)}`)
}

// turystack:if phone_proof || phone_required || invite_to_phone
/** A new number of the run, from the range no carrier assigns. */
export function uniquePhone(run = testRun()): string {
  return run.phone()
}

// turystack:end
// turystack:if phone_required || invite_to_phone
const phones = new Map<string, string>()

/** The number of whoever a test names by this address: one of the run's, the same every time. */
export function phoneOf(address: string, run = testRun()): string {
  const phone = phones.get(address) ?? uniquePhone(run)

  phones.set(address, phone)

  return phone
}

// turystack:end
/** The contacts of a person, by address: the number a test gave them, or the one the test audience derives. */
function contactsOf(email: string) {
  return {
// turystack:if email_required
    email,
// turystack:end
// turystack:if phone_required
    phone: phones.get(email) ?? testPhoneOf(email),
// turystack:end
  }
}

const ORIGINS = {
  backoffice: 'BACKOFFICE_ORIGIN',
  console: 'CONSOLE_ORIGIN',
  // turystack:audience-e2e-origins
} as const

type Client = keyof typeof ORIGINS

type IamMessage =
  | {
      code: string
      kind: 'code'
      purpose: string
      to: string
    }
  | {
      email: string
      kind: 'email_changed'
      to: string
    }
  | {
      kind: 'invitation'
      link: string
      organization_name: string
      to: string
      token: string
    }

type MessageOf<TKind extends IamMessage['kind']> = Extract<
  IamMessage,
  {
    kind: TKind
  }
>

/** Whose mailbox is read: a run sees only the addresses it handed out. */
type MessageReader = Pick<TestRunClient, 'lastMessage'>

/**
 * The last message of a kind the product sent to an address of the run, as
 * the person would have received it — read from the run's mailbox.
 */
async function lastMessage<TKind extends IamMessage['kind']>(
  to: string,
  kind: TKind,
  run: MessageReader = testRun(),
): Promise<MessageOf<TKind> | undefined> {
  const sent = await run.lastMessage(to, `iam.${kind}`)

  return sent
    ? ({
        ...sent,
        kind,
      } as unknown as MessageOf<TKind>)
    : undefined
}

/**
 * The message of a kind that reaches an address after an action: the
 * delivery is asynchronous once a real transport sends it, so the mailbox
 * is read until it shows, never waited on with a sleep.
 */
export function deliveredTo<TKind extends IamMessage['kind']>(
  to: string,
  kind: TKind,
  isTheOne: (message: MessageOf<TKind>) => boolean = () => true,
  run: MessageReader = testRun(),
) {
  return eventually(
    () => lastMessage(to, kind, run),
    (message) => {
      if (message === undefined) {
        return false
      }

      return isTheOne(message)
    },
    {
      what: `the ${kind} for ${to} in the run's mailbox`,
    },
  ) as Promise<MessageOf<TKind>>
}

// turystack:if notice_email && email_required
/**
 * The notice sent to a person by their id. The worker finds the address after
 * the run's mark was taken, so the mailbox answers it by its subject alone.
 */
export function noticeTo(
  to: string,
  notice: keyof typeof NOTICE_SUBJECTS,
): Promise<TestMessage | undefined> {
  const subjects = NOTICE_SUBJECTS[notice].map(
    (subject) => new RegExp(`^${subject.replaceAll(/\{\w+\}/gu, '.+')}$`, 'u'),
  )

  return eventually(
    async () => {
      const received = await testRun().messagesTo(to)

      return received.find((message) =>
        subjects.some((subject) => subject.test(String(message.subject))),
      )
    },
    (message) => message !== undefined,
    {
      what: `the ${notice} notice for ${to} in the run's mailbox`,
    },
  )
}

// turystack:end

export async function authorize(client: Client = 'console'): Promise<{
  exchange: (redirectTo: string) => Promise<string>
  exchangeSession: (redirectTo: string) => Promise<{
    access_token: string
    refresh_token: string
  }>
  transactionId: string
}> {
  const api = apiClient()
  const verifier = randomBytes(32).toString('base64url')
  const origin = testTarget().origins[client]

  assert(origin, `no address for the ${client} site: set ${ORIGINS[client]}`)

  const redirectUri = clientRedirectUri(client, origin)

  assert(redirectUri, `the ${client} client is not registered`)

  const started = await api
    .get('/api/v1/auth/authorize')
    .query({
      client_id: client,
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      code_challenge_method: 'S256',
      redirect_uri: redirectUri,
    })
    .expect(302)
  const transactionId = new URL(
    String(started.headers.location ?? ''),
    testTarget().apiUrl,
  ).searchParams.get('transaction_id')

  assert(transactionId, 'the authorization answered no transaction')

  async function exchangeSession(redirectTo: string) {
    const code = new URL(redirectTo).searchParams.get('code')
    const exchanged = await api
      .post('/api/v1/auth/token')
      .set('User-Agent', 'Mozilla/5.0 (Macintosh) Chrome/129.0 Safari/537.36')
      .send({
        client_id: client,
        code,
        code_verifier: verifier,
        redirect_uri: redirectUri,
      })
      .expect(200)
    const cookies = cookiesOf(exchanged)
    const session = cookies[`session_${client}`]
    const refresh = cookies[`refresh_${client}`]

    assert(session, 'the token exchange set no session cookie')
    assert(refresh, 'the token exchange set no refresh cookie')

    return {
      access_token: session,
      refresh_token: refresh,
    }
  }

  return {
    async exchange(redirectTo) {
      return (await exchangeSession(redirectTo)).access_token
    },
    exchangeSession,
    transactionId,
  }
}

// turystack:if sign_in_password
/**
 * A person who signs in with a password the way a person does — the
 * client's authorization, the password, the code exchanged for the session
 * cookies. The same path on every target, `prd` included.
 */
export async function signIn(
  account: {
    __SIGN_IN_CONTACT__: string
    password: string
  },
  client: Client = 'console',
): Promise<
  Session & {
    next_action: {
      type: 'redirect'
      url: string
    }
  }
> {
  const flow = await authorize(client)
  const signedIn = await apiClient()
    .post('/api/v1/auth/sign-in')
    .send({
      __IDENTIFIER__: account.__SIGN_IN_CONTACT__,
      password: account.password,
      transaction_id: flow.transactionId,
    })
    .expect(200)
  const session = await flow.exchangeSession(
    signedIn.body.next_action.url,
  )
  const profile = await apiClient()
    .get(`/api/v1/${client}/profile`)
    .set('Authorization', `Bearer ${session.access_token}`)
    .expect(200)

  return {
    access_token: session.access_token,
// turystack:if email_required
    email: profile.body.user.email,
// turystack:end
    next_action: signedIn.body.next_action,
    password: account.password,
// turystack:if phone_required
    phone: profile.body.user.phone,
// turystack:end
    refresh_token: session.refresh_token,
    user_id: profile.body.user.user_id,
  }
}

/** What the sign-in answers a person the application does not serve. */
export async function signInRefusal(
  account: {
    __SIGN_IN_CONTACT__: string
    password?: string
  },
  client: Client = 'console',
): Promise<string> {
  const flow = await authorize(client)
  const { body, status } = await apiClient()
    .post('/api/v1/auth/sign-in')
    .send({
      __IDENTIFIER__: account.__SIGN_IN_CONTACT__,
      password: account.password,
      transaction_id: flow.transactionId,
    })

  return `${status} ${body.code}`
}

// turystack:else
/**
 * The authorization of a person of the run completed: the test audience finds
 * them by their address and answers where the browser goes next. The same path
 * on every target, `prd` included.
 */
export async function completeAuthorization(
  account: Pick<Session, 'address'>,
  transactionId: string,
) {
  // `e2e+<stage>-<run>-<label>@<domain>`: the file's own run, or one a test opened.
  const [, runId, label] = RUN_ADDRESS.exec(account.address) ?? []

  assert(runId && label, `${account.address} is no address of a run`)

  const { apiKey, apiUrl } = testTarget()
  const handed = await new TestAudienceClient({
    apiKey,
    apiUrl,
  }).request<{
    email: string
    redirect_to?: string
    user_id: string
  }>('POST', `/runs/${runId}/tenants`, {
    body: {
      label,
      transaction_id: transactionId,
    },
  })

  assert(
    typeof handed.redirect_to === 'string',
    'the test audience completed no authorization',
  )

  return {
    email: handed.email,
    redirectTo: handed.redirect_to,
    userId: handed.user_id,
  }
}

/** A person of the run signed in: their authorization completed, its code exchanged for the session cookies. */
export async function signIn(
  account: Pick<Session, 'address'>,
  client: Client = 'console',
): Promise<Session> {
  const flow = await authorize(client)
  const completed = await completeAuthorization(account, flow.transactionId)
  const session = await flow.exchangeSession(completed.redirectTo)

  return {
    access_token: session.access_token,
    ...contactsOf(completed.email),
    address: account.address,
    refresh_token: session.refresh_token,
    user_id: completed.userId,
  }
}

// turystack:end
// turystack:if !sign_in_password
/** What the sign-in answers a person the application does not serve. */
export async function signInRefusal(
  account: Pick<Session, 'address'>,
  client: Client = 'console',
): Promise<string> {
  const flow = await authorize(client)

  try {
    await completeAuthorization(account, flow.transactionId)
  } catch (error) {
    if (error instanceof TestAudienceRequestError) {
      const { code } = error.body as {
        code: string
      }

      return `${error.status} ${code}`
    }

    throw error
  }

  return 'signed in'
}

// turystack:end
/** The organization the session acts for. */
export async function organizationOf(
  session: Session,
  client: Client = 'console',
): Promise<string> {
  const profile = await requestAs(session, client, 'GET', 'profile').expect(
    200,
  )

  return profile.body.organization.organization_id
}

// turystack:if sign_in_password
/** The owner of a tenant the test audience created (`useTenant`), signed in. */
export function ownerOf(tenant: {
  email: string
  owner_password?: unknown
}): Promise<Session> {
  assert(
    typeof tenant.owner_password === 'string',
    'the tenant came without the owner password',
  )

  return signIn({
    ...contactsOf(tenant.email),
    password: tenant.owner_password,
  })
}

// turystack:else
/** The owner of a tenant the test audience created (`useTenant`), signed in. */
export function ownerOf(tenant: { email: string }): Promise<Session> {
  return signIn({
    address: tenant.email,
  })
}

// turystack:end
// turystack:if sign_up_form
export async function signUp(
  extra: Record<string, unknown> = {},
): Promise<Session> {
  const api = apiClient()
// turystack:if sign_in_password
// turystack:if email_required
  const email = uniqueEmail()
// turystack:end
// turystack:if phone_required
  const phone = uniquePhone()
// turystack:end
// turystack:else
  const address = uniqueEmail()
// turystack:if email_required
  const email = address
// turystack:end
// turystack:if phone_required
  const phone = phoneOf(address)
// turystack:end
// turystack:end
  const flow = await authorize()
  const signedUp = await api
    .post('/api/v1/auth/sign-up')
    .send({
// turystack:if email_required
      email,
// turystack:end
// turystack:if sign_up_email_code
      email_code: await codeSentTo(email, 'sign_up', flow.transactionId),
// turystack:end
      name: 'Ana Ribeiro',
      // One name each: files side by side would race for the same slug.
      organization_name: `Acme ${randomUUID().slice(0, 8)}`,
// turystack:if sign_in_password
      password: PASSWORD,
// turystack:end
// turystack:if phone_required
      phone,
// turystack:end
// turystack:if sign_up_phone_code
      phone_code: await codeSentTo(phone, 'sign_up', flow.transactionId),
// turystack:end
      transaction_id: flow.transactionId,
      ...extra,
    })
    .expect(201)
  const session = await flow.exchangeSession(
    signedUp.body.next_action.url,
  )
  const profile = await api
    .get('/api/v1/console/profile')
    .set('Authorization', `Bearer ${session.access_token}`)
    .expect(200)

  return {
    access_token: session.access_token,
// turystack:if email_required
    email,
// turystack:end
// turystack:if sign_in_password
    password: String(extra.password ?? PASSWORD),
// turystack:else
    address,
// turystack:end
// turystack:if phone_required
    phone,
// turystack:end
    refresh_token: session.refresh_token,
    user_id: profile.body.user.user_id,
  }
}

// turystack:else
/** A person of the run and their organization, made by the test audience: the product has no form that opens an account. */
export async function signUp(): Promise<Session> {
// turystack:if sign_in_password
  const person = await ownerOf(
    await testRun().createTenant(`person-${randomUUID().slice(0, 8)}`),
  )
// turystack:else
  const person = await signIn({
    address: uniqueEmail(),
  })
// turystack:end

  // The run names an organization after itself; the tests look for one of a customer.
  await testRun().changeRow('iam_organization', await organizationOf(person), {
    name: `Acme ${randomUUID().slice(0, 8)}`,
  })

  return person
}

// turystack:end
/**
 * A platform operator of the run, signed in to the backoffice: the test
 * audience hands the run the person — at the run's address, with the
 * operator role in the platform, removed by the cleanup — and completes the
 * authorization for them. The same label is the same person, so asking
// turystack:if sign_in_password
 * again under it opens a second session of theirs; their password is
 * handed over once, the first time.
// turystack:else
 * again under it opens a second session of theirs.
// turystack:end
 *
 * With `keys`, the person holds those and no other: a run-scoped platform
 * role of their own, removed with them. The same label with other keys is
 * refused (409): another set needs another label.
 */
export async function operator(
  label = `operator-${randomUUID().slice(0, 8)}`,
  options: {
    keys?: readonly string[]
  } = {},
): Promise<Operator> {
  const flow = await authorize('backoffice')
  const handed = await testRun().createOperator(label, {
    keys: options.keys,
    transactionId: flow.transactionId,
  })

  assert(
    typeof handed.redirect_to === 'string',
    'the test audience handed an operator but completed no authorization',
  )

  const session = await flow.exchangeSession(
    handed.redirect_to,
  )

  return {
    access_token: session.access_token,
    ...contactsOf(handed.email),
    label,
// turystack:if !sign_in_password
    address: handed.email,
// turystack:end
// turystack:if sign_in_password
    ...(typeof handed.operator_password === 'string'
      ? {
          password: handed.operator_password,
        }
      : {}),
// turystack:end
    refresh_token: session.refresh_token,
    user_id: handed.user_id,
  }
}

/** An operator whose role grants no key at all. */
export function operatorWithoutKeys(): Promise<Operator> {
  return operator(`no-keys-${randomUUID().slice(0, 8)}`, {
    keys: [],
  })
}

/** The id of a role the product ships, by key. */
export async function shippedRole(
  owner: Session,
  key: string,
  client: Client = 'console',
): Promise<string> {
  const roles = await apiClient()
    .get(`/api/v1/${client}/roles`)
    .query({
      limit: 50,
    })
    .set('Authorization', `Bearer ${owner.access_token}`)
    .expect(200)
  const role = (
    roles.body.data as {
      key: string
      kind: string
      role_id: string
    }[]
  ).find(
    (candidate) => candidate.key === key && candidate.kind !== 'organization',
  )

  assert(role, `the ${key} role is not seeded: run pnpm database:seed`)

  return role.role_id
}

/** What a person is invited by: the address, or the number where an invitation takes no address. */
export function inviteeOf(
  email: string,
// turystack:if !invite_to_email
  run = testRun(),
// turystack:end
) {
  return {
// turystack:if invite_to_email
    email,
// turystack:else
    phone: phoneOf(email, run),
// turystack:end
  }
}

type SentOffer = {
  /** What whoever invited, or sent it again, was answered. */
  answer: {
    link?: string
  }
  email: string
  /** The link of before, when the offer was sent again. */
  previous?: string
  /** The run the address belongs to, when it is not the file's. */
  run?: MessageReader
}

// turystack:if invite_email || invite_whatsapp
/** The link of an offer as whoever was invited received it, read from the run's mailbox. */
export async function offerLink({
  email,
  previous,
  run,
}: SentOffer): Promise<string> {
// turystack:if invite_email
  const { link } = await deliveredTo(
    email,
    'invitation',
    (message) => message.link !== previous,
    run,
  )
// turystack:else
  const { link } = await deliveredTo(
    phoneOf(email),
    'invitation',
    (message) => message.link !== previous,
    run,
  )
// turystack:end

  return link
}
// turystack:else
/** The link of an offer: only whoever invited is answered with it, to copy. */
export async function offerLink({ answer }: SentOffer): Promise<string> {
  assert(answer.link, 'the answer to whoever invited carries no link')

  return answer.link
}
// turystack:end

export function tokenOf(link: string): string {
  return new URL(link).searchParams.get('token') ?? ''
}

// turystack:if invite_link
/** What a copied link becomes once the code sent to the contact invited is typed. */
export async function provedToken(
  email: string,
  token: string,
): Promise<string> {
  const contact = inviteeOf(email).__INVITED_CONTACT__
  const before = await lastMessage(contact, 'code')

  await apiClient()
    .post('/api/v1/auth/invitation:send-code')
    .send({
      token,
    })
    .expect(200)

  const { code } = await deliveredTo(
    contact,
    'code',
    (message) => message.code !== before?.code,
  )
  const proved = await apiClient()
    .post('/api/v1/auth/invitation:verify')
    .send({
      code,
      token,
    })
    .expect(200)

  return proved.body.invitation_token
}

// turystack:end
/** The token an offer is accepted with: the link's, once it proves the contact. */
export async function offerToken(offer: SentOffer): Promise<string> {
  const token = tokenOf(await offerLink(offer))

// turystack:if invite_email || invite_whatsapp
  return token
// turystack:else
  return provedToken(offer.email, token)
// turystack:end
}

/**
 * Invites an address into the owner's organization, or to the platform's
 * team from the backoffice, and answers the link that reached them and the
 * token that accepts it.
 */
export async function invite(
  owner: Session,
  email: string,
  extra: Record<string, unknown> = {},
  client: Client = 'console',
): Promise<{
  invitation_id: string
  link: string
  token: string
}> {
  const invitationCreated = await apiClient()
    .post(`/api/v1/${client}/invitations`)
    .set('Authorization', `Bearer ${owner.access_token}`)
    .send({
      ...inviteeOf(email),
      role_id: await shippedRole(
        owner,
        client === 'backoffice' ? 'operator' : 'member',
        client,
      ),
      ...extra,
    })
    .expect(201)
  const offer = {
    answer: invitationCreated.body,
    email,
  }

  return {
    invitation_id: invitationCreated.body.invitation_id,
    link: await offerLink(offer),
    token: await offerToken(offer),
  }
}

// turystack:if account_form
/**
 * A new person who joins the owner's organization, or the platform's team
 * from the backoffice, through an invitation, with the role the owner gave:
 * the whole real path, link included.
 */
export async function join(
  owner: Session,
  roleKey = 'member',
  client: Client = 'console',
): Promise<Session> {
  const api = apiClient()
  const email = uniqueEmail()
// turystack:if phone_required
  const phone = phoneOf(email)
// turystack:end
  const { token } = await invite(
    owner,
    email,
    {
      role_id: await shippedRole(owner, roleKey, client),
    },
    client,
  )
  const flow = await authorize(client)
  const accepted = await api
    .post('/api/v1/auth/invitation:accept')
    .send({
// turystack:if invitation_email && !invite_to_email
      email,
// turystack:end
// turystack:if invitation_email_code && !invite_to_email
      email_code: await codeSentTo(email, 'sign_up', flow.transactionId),
// turystack:end
      name: 'Bia Souza',
// turystack:if sign_in_password
      password: PASSWORD,
// turystack:end
// turystack:if phone_required && invite_to_email
      phone,
// turystack:end
// turystack:if sign_up_phone_code && invite_to_email
      phone_code: await codeSentTo(phone, 'sign_up', flow.transactionId),
// turystack:end
      token,
      transaction_id: flow.transactionId,
    })
    .expect(200)
  const session = await flow.exchangeSession(
    accepted.body.next_action.url,
  )
  const profile = await api
    .get(`/api/v1/${client}/profile`)
    .set('Authorization', `Bearer ${session.access_token}`)
    .expect(200)

  return {
    access_token: session.access_token,
// turystack:if email_required
    email,
// turystack:end
// turystack:if sign_in_password
    password: PASSWORD,
// turystack:else
    address: email,
// turystack:end
// turystack:if phone_required
    phone,
// turystack:end
    refresh_token: session.refresh_token,
    user_id: profile.body.user.user_id,
  }
}

// turystack:else
/** A new person of the owner's organization, with the role given: written through the test audience, because only a provider accepts an invitation. */
export async function join(
  owner: Session,
  roleKey = 'member',
): Promise<Session> {
  const run = testRun()
  const address = uniqueEmail()
  const [person] = await run.seed<{
    user_id: string
  }>('iam_user', [
    {
      ...contactsOf(address),
      name: 'Bia Souza',
    },
  ])

  assert(person, 'the person was not written')
  await run.seed('iam_membership', [
    {
      organization_id: await organizationOf(owner),
      role_id: await shippedRole(owner, roleKey),
      user_id: person.user_id,
    },
  ])

  return signIn({
    address,
  })
}

// turystack:end
/** A person who already has an account joins the owner's organization too, as a member. */
export async function joinAnother(
  owner: Session,
  person: Session,
): Promise<void> {
// turystack:if account_form
  const { token } = await invite(
    owner,
// turystack:if email_required
    person.email,
// turystack:else
    uniqueEmail(),
// turystack:end
  )

  await apiClient()
    .post('/api/v1/auth/invitation:accept')
    .send({
// turystack:if invitation_identifier
      identifier: person.__SIGN_IN_CONTACT__,
// turystack:end
// turystack:if sign_in_password
      password: person.password,
// turystack:else
      code: await codeSentTo(person.__SIGN_IN_CONTACT__, 'sign_in'),
// turystack:end
      token,
      transaction_id: (await authorize()).transactionId,
    })
    .expect(200)
// turystack:else
  await testRun().seed('iam_membership', [
    {
      organization_id: await organizationOf(owner),
      role_id: await shippedRole(owner, 'member'),
      user_id: person.user_id,
    },
  ])
// turystack:end
}

// turystack:if code_request
/** The code IAM sent to a contact after `POST code`, once it was delivered. */
export async function codeSentTo(
  contact: string,
// turystack:if sign_up_code
// turystack:if account_code
  purpose: __ACCOUNT_CODE_PURPOSES__ | 'sign_up',
// turystack:else
  purpose: 'sign_up',
// turystack:end
  transactionId?: string,
// turystack:else
  purpose: __ACCOUNT_CODE_PURPOSES__,
// turystack:end
): Promise<string> {
  const before = await lastMessage(contact, 'code')

  await apiClient()
    .post('/api/v1/auth/code')
    .send({
      __IDENTIFIER__: contact,
      purpose,
// turystack:if sign_up_code
      transaction_id: transactionId ?? (await authorize()).transactionId,
// turystack:end
    })
    .expect(200)

  const sent = await deliveredTo(
    contact,
    'code',
    (message) => message.code !== before?.code && message.purpose === purpose,
  )

  return sent.code
}

// turystack:end
/**
 * A person of an organization whose role grants no key at all. The product
 * grants every role the keys of the person's own account, so this one is
 * written through the test audience, inside the run.
 */
export async function withoutKeys(): Promise<Session> {
  const session = await signUp()
  const run = testRun()
  const [membership] = await run.findRows<{
    membership_id: string
    organization_id: string
  }>('iam_membership', {
    user_id: session.user_id,
  })

  assert(membership, 'the person holds no membership to narrow')

  const [role] = await run.seed<{
    role_id: string
  }>('iam_role', [
    {
      description: null,
      key: `no-keys-${randomUUID().slice(0, 8)}`,
      kind: 'organization',
      name: 'No keys',
      organization_id: membership.organization_id,
    },
  ])

  assert(role, 'the role with no keys was not written')

  await run.changeRow('iam_membership', membership.membership_id, {
    role_id: role.role_id,
  })

  return session
}

/** A request on an audience's prefix, as the session's bearer. */
export function requestAs(
  session: Pick<Session, 'access_token'> | undefined,
  audience: string,
  method: 'DELETE' | 'GET' | 'PATCH' | 'POST' | 'PUT',
  path: string,
) {
  const pending = apiClient().request(method, `/api/v1/${audience}/${path}`)

  return session === undefined
    ? pending
    : pending.set('Authorization', `Bearer ${session.access_token}`)
}

/** What a response set as cookies, raw: the `Set-Cookie` lines. */
export function setCookies(response: ApiResponse): string[] {
  return response.headers['set-cookie'] ?? []
}
