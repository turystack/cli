// turystack:if invitation_code
import { act, screen } from '@testing-library/react'
// turystack:else
import { screen } from '@testing-library/react'
// turystack:end
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

// turystack:if sign_in_social
import type { SocialProviderSetting } from '@turystack/infra/site-config'
// turystack:end
import { apiFailure, renderWithProviders } from '@turystack/react-testing'

// turystack:if invitation_code || account_form && sign_up_phone_code || account_form && invitation_email_code
import { makeCodeDispatch } from '@/support/test/fixtures/code-dispatch'
// turystack:end

import { InvitationAcceptance } from './invitation-acceptance'
// turystack:if !company
import { brand } from '__SCOPE__/brand'
// turystack:end
// turystack:if invitation_code
import { RESEND_COUNTDOWN_SECONDS } from '__SCOPE__/web-ui'
// turystack:end
import { answerWith } from '__SCOPE__/web-ui/testing'
// turystack:if account_form
import { acceptInvitation } from '@/~sdk/invitation/accept-invitation'
// turystack:end
import { getInvitation } from '@/~sdk/invitation/get-invitation'
// turystack:if invitation_code || account_form && sign_up_phone_code || invitation_email_code
import { sendCode } from '@/~sdk/session/send-code'
// turystack:end
import type { InvitationPreview } from '@/~sdk/types/invitation-preview'
import messages from '@/i18n/__BASE_LOCALE__/index'

const read = vi.fn()
// turystack:if sign_in_social
const configured = vi.hoisted(() => ({
  providers: [] as SocialProviderSetting[],
}))
// turystack:end
// turystack:if account_form
const accept = vi.fn()
// turystack:end
// turystack:if invitation_code || account_form && sign_up_phone_code || invitation_email_code
const requestCode = vi.fn()
// turystack:end

// turystack:if sign_in_social
vi.mock('__SCOPE__/web-ui/client', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('__SCOPE__/web-ui/client')>()

  return {
    ...original,
    siteConfig: () => ({
      ...original.siteConfig(),
      socialProviders: configured.providers,
    }),
  }
})

// turystack:end
answerWith(getInvitation, read)

// turystack:if account_form
answerWith(acceptInvitation, accept)

// turystack:end
// turystack:if invitation_code || account_form && sign_up_phone_code || invitation_email_code
answerWith(sendCode, requestCode)

// turystack:end
// turystack:if account_form
vi.mock('@/support/browser-time-zone/browser-time-zone', () => ({
  browserTimeZone: () => 'America/Sao_Paulo',
}))

// turystack:end
const copy = messages.iam.invitation
// turystack:if account_form
// turystack:if phone_required && invite_to_email || invitation_email && !invite_to_email
const newAccount = messages.iam.__OTHER_CONTACT__.submit
// turystack:else
const newAccount = copy.create
// turystack:end
// turystack:end
// turystack:if sign_in_password
const STRONG = 'Vermelho-Girassol-1987'
// turystack:end

class NoResize {
  disconnect() {
    return undefined
  }

  observe() {
    return undefined
  }

  unobserve() {
    return undefined
  }
}

function nothingThere() {
  return null
}

// turystack:if company
const OFFERED = 'Ribeiro Turismo'
// turystack:else
const OFFERED = messages.iam.invitation.team.replace('{brand}', brand.name)
// turystack:end

function preview(): InvitationPreview {
  return {
// turystack:if invite_link
    destination: null,
// turystack:end
    __INVITED_CONTACT__: '__INVITED_VALUE__',
    expires_at: '2026-09-14T09:41:33.000Z',
    // turystack:if company
    organization: {
      kind: 'customer',
      name: 'Ribeiro Turismo',
    },
    // turystack:end
// turystack:if invite_to_email && invite_to_phone
    phone: null,
// turystack:end
    // turystack:if company
    role: {
      key: 'member',
      name: 'Member',
    },
    // turystack:else
    role: {
      key: 'operator',
      name: 'Operator',
    },
    // turystack:end
    // turystack:if workspaces
    workspace: null,
    // turystack:end
  }
}

function mount(transactionId = 'tx_1', token = 'k3Jf9xQ2') {
// turystack:if account_form || sign_in_apple
  const onAccepted = vi.fn()
// turystack:end
  const onContinue = vi.fn()
// turystack:if invite_link
  const onProved = vi.fn()
// turystack:end
  const view = renderWithProviders(
    <InvitationAcceptance
      clientId="__INVITATION_APP__"
// turystack:if account_form || sign_in_apple
      onAccepted={onAccepted}
// turystack:end
      onContinue={onContinue}
// turystack:if invite_link
      onProved={onProved}
// turystack:end
      token={token}
      transactionId={transactionId}
    />,
  )

  return {
    ...view,
// turystack:if account_form || sign_in_apple
    onAccepted,
// turystack:end
    onContinue,
// turystack:if invite_link
    onProved,
// turystack:end
  }
}

// turystack:if account_form
async function sayExisting(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    await screen.findByRole('button', {
      name: copy.haveAccount,
    }),
  )
}

// turystack:if invitation_identifier
async function identify(user: ReturnType<typeof userEvent.setup>) {
  const field = await screen.findByRole('textbox', {
    name: messages.iam.signIn.identifier.__ACCOUNT_CONTACT__.label,
  })

  // It starts with the contact the link proved.
  await user.clear(field)
  await user.type(field, '__ACCOUNT_VALUE__')
}

// turystack:end
// turystack:end
function retry() {
  return screen.queryByRole('button', {
    name: messages.app.actions.tryAgain,
  })
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  vi.stubGlobal('ResizeObserver', NoResize)
  document.elementFromPoint = nothingThere
})

// turystack:if invitation_code
async function waitOutTheCountdown(seconds = RESEND_COUNTDOWN_SECONDS) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(seconds * 1000)
  })
}

function resendIn(time: string) {
  return copy.resendIn.replace('{time}', time)
}

// turystack:end
describe('the outcomes of the invitation read @five-outcomes', () => {
  it('pending: the card and no answer yet', () => {
    read.mockReturnValue(new Promise(() => undefined))

    mount()

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: copy.title,
      }),
    ).toBeDefined()
    expect(retry()).toBeNull()
  })

  it('error: a failure in its words, with a retry', async () => {
    read.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Service Unavailable'),
    )

    mount()

    expect(
      await screen.findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
    expect(retry()).not.toBeNull()
  })

  it('denied: a link nobody can accept says so, with no retry @denial-visible', async () => {
    read.mockRejectedValue(
      apiFailure(401, 'iam.invitation_not_acceptable', 'Not acceptable'),
    )

    mount()

    expect(
      await screen.findByText(messages.iam.errors.invitation_not_acceptable),
    ).toBeDefined()
    expect(screen.getByText(copy.unavailable)).toBeDefined()
    expect(retry()).toBeNull()
  })

  it('empty: decided as never — a link that opens answers what it offers', async () => {
    read.mockResolvedValue(preview())

    mount()

    expect(await screen.findByText(OFFERED)).toBeDefined()
  })

  it('success: what it offers, before the answer', async () => {
    read.mockResolvedValue(preview())

    mount()

    expect(await screen.findByText(OFFERED)).toBeDefined()
    expect(
      // turystack:if company
      // turystack:if localized_content
      screen.getByText('Member'),
      // turystack:else
      screen.getByText(messages.iam.shippedRoles.member.name),
      // turystack:end
      // turystack:else
      // turystack:if localized_content
      screen.getByText('Operator'),
      // turystack:else
      screen.getByText(messages.iam.shippedRoles.operator.name),
      // turystack:end
      // turystack:end
    ).toBeDefined()
  })
})

describe('accepting', () => {
// turystack:if account_form
  it('shows an example of each format on a new account', async () => {
    read.mockResolvedValue(preview())

    mount()

    expect(
      (
        await screen.findByRole('textbox', {
          name: copy.name,
        })
      ).getAttribute('placeholder'),
    ).toBe(copy.namePlaceholder)
// turystack:if sign_in_password
    expect(
      screen.getByLabelText(copy.newPassword).getAttribute('placeholder'),
    ).toBe(copy.newPasswordPlaceholder)
    // The strength meter stands where the rules were.
    expect(screen.queryByText(copy.passwordHint)).toBeNull()
// turystack:end
  })

// turystack:end
  it('reads the invitation by its token, keyed by it', async () => {
    read.mockResolvedValue(preview())

    mount()

    await screen.findByText(OFFERED)

    expect(read.mock.calls[0]?.[0].headers).toEqual({
      'invitation-token': 'k3Jf9xQ2',
    })
  })

// turystack:if account_form
  it('creates the account of a new address, and hands the redirect up', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(preview())
    accept.mockResolvedValue({
      next_action: {
        type: 'redirect',
        url: 'http://__INVITATION_APP__.__PROJECT__.localhost:1356/callback?code=abc',
      },
    })

    // turystack:if sign_up_phone_code || invitation_email_code
    requestCode.mockImplementation(() => Promise.resolve(makeCodeDispatch()))
    // turystack:end
    const { onAccepted } = mount()

    await user.type(
      await screen.findByRole('textbox', {
        name: copy.name,
      }),
      'Bia Souza',
    )
// turystack:if sign_in_password
    await user.type(screen.getByLabelText(copy.newPassword), STRONG)
// turystack:end
    await user.click(
      screen.getByRole('button', {
        name: newAccount,
      }),
    )
    // turystack:if phone_required && invite_to_email
    await user.type(
      await screen.findByRole('textbox', {
        name: messages.iam.phone.label,
      }),
      '+5511998877665',
    )
    await user.click(
      screen.getByRole('button', {
        name: messages.iam.phone.submit,
      }),
    )
    // turystack:if sign_up_phone_code && invite_to_email
    await user.type(
      await screen.findByRole('textbox', {
        name: messages.iam.signUp.code.phone,
      }),
      '482913',
    )
    await user.click(
      screen.getByRole('button', {
        name: messages.iam.signUp.code.submit,
      }),
    )
    // turystack:end
    // turystack:end
    // turystack:if invitation_email && !invite_to_email
    await user.type(
      await screen.findByRole('textbox', {
        name: messages.iam.email.label,
      }),
      'bia@acme.test',
    )
    await user.click(
      screen.getByRole('button', {
        name: messages.iam.email.submit,
      }),
    )
    // turystack:if invitation_email_code
    await user.type(
      await screen.findByRole('textbox', {
        name: messages.iam.signUp.code.email,
      }),
      '482913',
    )
    await user.click(
      screen.getByRole('button', {
        name: messages.iam.signUp.code.submit,
      }),
    )
    // turystack:end
    // turystack:end

    await vi.waitFor(() => {
      expect(accept.mock.calls[0]?.[0].body).toEqual({
        // turystack:if invitation_email && !invite_to_email
        email: 'bia@acme.test',
        // turystack:end
        // turystack:if invitation_email_code && !invite_to_email
        email_code: '482913',
        // turystack:end
        name: 'Bia Souza',
// turystack:if sign_in_password
        password: STRONG,
// turystack:end
        // turystack:if phone_required && invite_to_email
        phone: '+5511998877665',
        // turystack:end
        // turystack:if sign_up_phone_code && invite_to_email
        phone_code: '482913',
        // turystack:end
        time_zone: 'America/Sao_Paulo',
        token: 'k3Jf9xQ2',
        transaction_id: 'tx_1',
      })
    })
    expect(onAccepted).toHaveBeenCalledWith(
      'http://__INVITATION_APP__.__PROJECT__.localhost:1356/callback?code=abc',
    )
  })

// turystack:end
// turystack:if invite_to_email && invite_to_phone && account_form && invitation_email
  it('asks the address of who the invitation reached by WhatsApp', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue({
      ...preview(),
      email: null,
      phone: '+5511998877660',
    })
    // turystack:if invitation_email_code
    requestCode.mockImplementation(() => Promise.resolve(makeCodeDispatch()))
    // turystack:end
    mount()

    await user.type(
      await screen.findByRole('textbox', {
        name: copy.name,
      }),
      'Bia Souza',
    )
// turystack:if sign_in_password
    await user.type(screen.getByLabelText(copy.newPassword), STRONG)
// turystack:end
    await user.click(
      screen.getByRole('button', {
        name: messages.iam.email.submit,
      }),
    )

    expect(
      await screen.findByRole('textbox', {
        name: messages.iam.email.label,
      }),
    ).toBeDefined()
    expect(accept).not.toHaveBeenCalled()
  })

// turystack:end
// turystack:if account_form
  it('offers both answers: a new account, or the one the person says they have', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(preview())
    mount()

    expect(
      await screen.findByRole('button', {
        name: newAccount,
      }),
    ).toBeDefined()

    await sayExisting(user)

    expect(
      screen.queryByRole('textbox', {
        name: copy.name,
      }),
    ).toBeNull()

    await user.click(
      screen.getByRole('button', {
        name: copy.newAccount,
      }),
    )

    expect(
      screen.getByRole('textbox', {
        name: copy.name,
      }),
    ).toBeDefined()
  })

// turystack:end
// turystack:if sign_in_password
  it('asks an existing address for its password, and shows a wrong one in its words', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(preview())
    accept.mockRejectedValue(
      apiFailure(401, 'iam.invalid_credentials', 'Invalid'),
    )

    mount()

    await sayExisting(user)
    // turystack:if invitation_identifier
    await identify(user)
    // turystack:end

    await user.type(
      await screen.findByLabelText(copy.password),
      'Errado-Total-2020',
    )
    await user.click(
      screen.getByRole('button', {
        name: copy.join,
      }),
    )

    expect(
      await screen.findByText(messages.iam.errors.invalid_credentials),
    ).toBeDefined()
  })

// turystack:end
// turystack:if invitation_code
  it('lets an existing address prove itself with a code', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(preview())
    requestCode.mockImplementation(() => Promise.resolve(makeCodeDispatch()))
    accept.mockResolvedValue({
      next_action: {
        type: 'redirect',
        url: 'http://__INVITATION_APP__.__PROJECT__.localhost:1356/callback?code=abc',
      },
    })

    mount()

    await sayExisting(user)
    // turystack:if invitation_identifier
    await identify(user)
    // turystack:end

    await user.click(
      await screen.findByRole('button', {
        name: copy.useCode,
      }),
    )
    await user.type(
      await screen.findByRole('textbox', {
        name: copy.code,
      }),
      '482913',
    )
    await user.click(
      screen.getByRole('button', {
        name: copy.join,
      }),
    )

    await vi.waitFor(() => {
      expect(accept.mock.calls[0]?.[0].body).toEqual({
        code: '482913',
        // turystack:if invitation_identifier
        identifier: '__ACCOUNT_VALUE__',
        // turystack:end
        time_zone: 'America/Sao_Paulo',
        token: 'k3Jf9xQ2',
        transaction_id: 'tx_1',
      })
    })
    expect(requestCode.mock.calls[0]?.[0].body).toEqual({
      // turystack:if invitation_identifier
      identifier: '__ACCOUNT_VALUE__',
      // turystack:else
      __IDENTIFIER__: '__INVITED_VALUE__',
      // turystack:end
      purpose: 'sign_in',
      // turystack:if sign_up_code
      transaction_id: 'tx_1',
      // turystack:end
    })
  })

// turystack:end
// turystack:if invitation_code
  it('holds a new code behind the countdown, then sends it to the same address and starts over', async () => {
    vi.useFakeTimers({
      shouldAdvanceTime: true,
    })

    const user = userEvent.setup({
      advanceTimers: vi.advanceTimersByTime,
    })

    read.mockResolvedValue(preview())
    requestCode.mockImplementation(() => Promise.resolve(makeCodeDispatch()))
    mount()

    await sayExisting(user)
    // turystack:if invitation_identifier
    await identify(user)
    // turystack:end

    await user.click(
      await screen.findByRole('button', {
        name: copy.useCode,
      }),
    )

    expect(
      (
        await screen.findByRole('button', {
          name: resendIn('1:00'),
        })
      ).hasAttribute('disabled'),
    ).toBe(true)

    await waitOutTheCountdown(15)

    expect(
      screen.getByRole('button', {
        name: resendIn('0:45'),
      }),
    ).toBeDefined()

    await waitOutTheCountdown(RESEND_COUNTDOWN_SECONDS - 15)
    await user.click(
      screen.getByRole('button', {
        name: copy.resend,
      }),
    )

    await vi.waitFor(() => {
      expect(requestCode).toHaveBeenCalledTimes(2)
    })
    expect(requestCode.mock.lastCall?.[0].body).toEqual({
      // turystack:if invitation_identifier
      identifier: '__ACCOUNT_VALUE__',
      // turystack:else
      __IDENTIFIER__: '__INVITED_VALUE__',
      // turystack:end
      purpose: 'sign_in',
      // turystack:if sign_up_code
      transaction_id: 'tx_1',
      // turystack:end
    })
    expect(
      await screen.findByRole('button', {
        name: resendIn('1:00'),
      }),
    ).toBeDefined()
  })

// turystack:end
  // turystack:if workspaces
  it('names the workspace the invitation opens, beside its organization', async () => {
    read.mockResolvedValue({
      ...preview(),
      workspace: {
        name: 'Vendas',
      },
    })

    mount()

    expect(await screen.findByText('Ribeiro Turismo · Vendas')).toBeDefined()
  })

  // turystack:end
// turystack:if account_form
  it('refuses a new account with a field missing, without asking the API', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(preview())
    mount()

    await user.click(
      await screen.findByRole('button', {
        name: newAccount,
      }),
    )

    expect(await screen.findByText(copy.nameInvalid)).toBeDefined()
    expect(accept).not.toHaveBeenCalled()
  })

// turystack:end
// turystack:if account_form
  it('says a refused new account above the form', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(preview())
    accept.mockRejectedValue(
      apiFailure(401, 'iam.invitation_not_acceptable', 'Not acceptable'),
    )
    // turystack:if sign_up_phone_code || invitation_email_code
    requestCode.mockImplementation(() => Promise.resolve(makeCodeDispatch()))
    // turystack:end
    mount()

    await user.type(
      await screen.findByRole('textbox', {
        name: copy.name,
      }),
      'Bia Souza',
    )
// turystack:if sign_in_password
    await user.type(screen.getByLabelText(copy.newPassword), STRONG)
// turystack:end
    await user.click(
      screen.getByRole('button', {
        name: newAccount,
      }),
    )
    // turystack:if phone_required && invite_to_email
    await user.type(
      await screen.findByRole('textbox', {
        name: messages.iam.phone.label,
      }),
      '+5511998877665',
    )
    await user.click(
      screen.getByRole('button', {
        name: messages.iam.phone.submit,
      }),
    )
    // turystack:if sign_up_phone_code && invite_to_email
    await user.type(
      await screen.findByRole('textbox', {
        name: messages.iam.signUp.code.phone,
      }),
      '482913',
    )
    await user.click(
      screen.getByRole('button', {
        name: messages.iam.signUp.code.submit,
      }),
    )
    // turystack:end
    // turystack:end
    // turystack:if invitation_email && !invite_to_email
    await user.type(
      await screen.findByRole('textbox', {
        name: messages.iam.email.label,
      }),
      'bia@acme.test',
    )
    await user.click(
      screen.getByRole('button', {
        name: messages.iam.email.submit,
      }),
    )
    // turystack:if invitation_email_code
    await user.type(
      await screen.findByRole('textbox', {
        name: messages.iam.signUp.code.email,
      }),
      '482913',
    )
    await user.click(
      screen.getByRole('button', {
        name: messages.iam.signUp.code.submit,
      }),
    )
    // turystack:end
    // turystack:end

    expect(
      await screen.findByText(messages.iam.errors.invitation_not_acceptable),
    ).toBeDefined()
  })

// turystack:end
// turystack:if sign_in_password
  it('asks an existing address for its password before asking the API', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(preview())
    mount()

    await sayExisting(user)
    // turystack:if invitation_identifier
    await identify(user)
    // turystack:end

    await user.click(
      await screen.findByRole('button', {
        name: copy.join,
      }),
    )

    expect(await screen.findByText(copy.passwordRequired)).toBeDefined()
    expect(accept).not.toHaveBeenCalled()
  })

// turystack:end
// turystack:if sign_in_password && invitation_code
  it('says a code that could not be sent, and goes back to the password on request', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(preview())
    requestCode.mockRejectedValueOnce(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )
    mount()

    await sayExisting(user)
    // turystack:if invitation_identifier
    await identify(user)
    // turystack:end

    await user.click(
      await screen.findByRole('button', {
        name: copy.useCode,
      }),
    )

    expect(
      await screen.findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()

    requestCode.mockImplementation(() => Promise.resolve(makeCodeDispatch()))
    await user.click(
      screen.getByRole('button', {
        name: copy.useCode,
      }),
    )
    await user.click(
      await screen.findByRole('button', {
        name: copy.usePassword,
      }),
    )

    expect(await screen.findByLabelText(copy.password)).toBeDefined()
  })

// turystack:end
// turystack:if sign_in_social
  it('offers each provider the stage turns on, in place of a form', async () => {
    configured.providers = [
      {
        clientId: 'client-1',
        provider: '__SOCIAL_PROVIDER__',
      },
    ]
    read.mockResolvedValue(preview())
    mount()

    expect(
      await screen.findByRole('button', {
        name: messages.iam.social.__SOCIAL_PROVIDER__,
      }),
    ).toBeDefined()
  })

// turystack:end
// turystack:if invite_link
  it('asks who opens a copied link to prove the contact first', async () => {
    read.mockResolvedValue({
      ...preview(),
      __INVITED_CONTACT__: null,
      destination: 'b•••@acme.test',
    })

    mount()

    expect(
      await screen.findByRole('button', {
        name: copy.proofSend,
      }),
    ).toBeDefined()
    expect(
      screen.queryByRole('button', {
        name: copy.continue,
      }),
    ).toBeNull()
// turystack:if account_form
    expect(
      screen.queryByRole('textbox', {
        name: copy.name,
      }),
    ).toBeNull()
// turystack:end
  })

// turystack:end
  it('without a sign-in to complete, offers to start one', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(preview())

    const { onContinue } = mount('')

    await user.click(
      await screen.findByRole('button', {
        name: copy.continue,
      }),
    )

// turystack:if company
    expect(onContinue).toHaveBeenCalledExactlyOnceWith('customer')
// turystack:else
    expect(onContinue).toHaveBeenCalledTimes(1)
// turystack:end
  })

  it('without a token, says where the link is', () => {
    mount('tx_1', '')

    expect(screen.getByText(copy.noToken)).toBeDefined()
  })

  it('has no accessibility violations @axe-clean', async () => {
    read.mockResolvedValue(preview())

    const { container } = mount()

    await screen.findByText(OFFERED)

    expect(await axe(container)).toHaveNoViolations()
  })
})
