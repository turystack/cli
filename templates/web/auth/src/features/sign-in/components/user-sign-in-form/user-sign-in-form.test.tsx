// turystack:file-if sign_in_password
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import { toast } from '@turystack/react-ui'

import { UserSignInForm } from './user-sign-in-form'
import { brand } from '__SCOPE__/brand'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { signIn } from '@/~sdk/session/sign-in'
import messages from '@/i18n/__BASE_LOCALE__/index'

const attempt = vi.fn()

answerWith(signIn, attempt)

// turystack:if sign_up_form
vi.mock('__SCOPE__/oauth-clients', async (importOriginal) => ({
  ...(await importOriginal<typeof import('__SCOPE__/oauth-clients')>()),
  opensSignUp: (id: string) => id === '__PRODUCT_APP__',
}))

// turystack:end
vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
  },
}))

const copy = messages.iam.signIn
// turystack:if phone_proof
const contact = messages.iam.signIn.identifier.__SIGN_IN_CONTACT__
// turystack:else
const contact = copy.email
// turystack:end

function mount(
  transactionId: string,
  onSignedIn = vi.fn(),
  clientId = '__PRODUCT_APP__',
) {
  const onForgotPassword = vi.fn()
// turystack:if sign_up_form
  const onSignUp = vi.fn()
// turystack:end
// turystack:if sign_in_code
  const onUseCode = vi.fn()
// turystack:end
  const view = renderWithProviders(
    <UserSignInForm
      clientId={clientId}
      onForgotPassword={onForgotPassword}
      onSignedIn={onSignedIn}
// turystack:if sign_up_form
      onSignUp={onSignUp}
// turystack:end
// turystack:if sign_in_code
      onUseCode={onUseCode}
// turystack:end
      transactionId={transactionId}
    />,
  )

  return {
    container: view.container,
    onForgotPassword,
    onSignedIn,
// turystack:if sign_up_form
    onSignUp,
// turystack:end
// turystack:if sign_in_code
    onUseCode,
// turystack:end
  }
}

// turystack:if phone_proof
async function submit(identifier = '__SIGN_IN_VALUE__') {
// turystack:else
async function submit(email = 'person@acme.test') {
// turystack:end
  const user = userEvent.setup()

  await user.type(
    screen.getByRole('textbox', {
      name: contact.label,
    }),
    __IDENTIFIER__,
  )
  await user.type(
    screen.getByLabelText(copy.password.label),
    'correct horse battery staple',
  )
  await user.click(
    screen.getByRole('button', {
      name: copy.submit,
    }),
  )
}

describe('the sign-in form', () => {
  it('asks for the application when there is no transaction', () => {
    mount('')

    expect(screen.getByText(copy.missingTransaction)).toBeDefined()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('names the product by the brand, its words spelling no name', () => {
    mount('tx_1')

    expect(copy.title).toContain('{brand}')
    expect(
      screen.getByRole('heading', {
        name: copy.title.replace('{brand}', brand.name),
      }),
    ).toBeDefined()
  })

  it('shows an example of each format, never the label again', () => {
    mount('tx_1')

    expect(
      screen
        .getByRole('textbox', {
          name: contact.label,
        })
        .getAttribute('placeholder'),
    ).toBe(contact.placeholder)
    expect(
      screen.getByLabelText(copy.password.label).getAttribute('placeholder'),
    ).toBe(copy.password.placeholder)
    expect(contact.placeholder).not.toBe(contact.label)
  })

  it('signs in inside the transaction and hands the redirect up', async () => {
    attempt.mockResolvedValue({
      next_action: {
        type: 'redirect',
        url: 'http://__PRODUCT_APP__.__PROJECT__.localhost:1356/callback?code=abc',
      },
    })
    const { onSignedIn } = mount('tx_1')

    await submit()

    expect(attempt.mock.calls[0]?.[0].body).toEqual({
      // turystack:if phone_proof
      identifier: '__SIGN_IN_VALUE__',
      // turystack:else
      email: 'person@acme.test',
      // turystack:end
      password: 'correct horse battery staple',
      transaction_id: 'tx_1',
    })
    await vi.waitFor(() => {
      expect(onSignedIn).toHaveBeenCalledWith(
        'http://__PRODUCT_APP__.__PROJECT__.localhost:1356/callback?code=abc',
      )
    })
  })

  it('follows no redirect to an origin that is no site of the client, and says so in a toast', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    attempt.mockResolvedValue({
      next_action: {
        type: 'redirect',
        url: 'https://evil.test/callback?code=abc',
      },
    })
    const { onSignedIn } = mount('tx_1')

    await submit()

    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(messages.app.errors.unexpected)
    })
    expect(onSignedIn).not.toHaveBeenCalled()
  })

  it('refuses an address that is not one, without asking the API', async () => {
    mount('tx_1')

    await submit('not-an-address')

    expect(await screen.findByText(contact.invalid)).toBeDefined()
    expect(attempt).not.toHaveBeenCalled()
  })

  it('shows a refusal in its own words and stays on the form', async () => {
    attempt.mockRejectedValue(
      apiFailure(401, 'iam.invalid_credentials', 'Invalid credentials'),
    )
    const { onSignedIn } = mount('tx_1')

    await submit()

    expect(
      await screen.findByText(messages.iam.errors.invalid_credentials),
    ).toBeDefined()
    expect(onSignedIn).not.toHaveBeenCalled()
  })

  it('says the wait a refusal asked for, and holds the submit for it', async () => {
    attempt.mockRejectedValue(
      apiFailure(429, 'rate_limit.exceeded', 'Too Many Requests', {
        retry_after: 42,
      }),
    )
    mount('tx_1')

    await submit()

    const alert = await screen.findByRole('alert')

    expect(alert.textContent).toContain(messages.rate_limit.errors.exceeded)
    expect(alert.textContent).toContain('42')

    await userEvent.setup().click(
      screen.getByRole('button', {
        name: copy.submit,
      }),
    )
    expect(attempt).toHaveBeenCalledTimes(1)
  })

  it('offers a new sign-in once this one ran out of time', async () => {
    attempt.mockRejectedValue(apiFailure(401, 'oauth.invalid_grant', 'Expired'))
    mount('tx_1')

    await submit()

    expect(
      await screen.findByRole('button', {
        name: messages.app.actions.signInAgain,
      }),
    ).toBeDefined()
  })

  it('reports a failure nobody expected and says it in a toast, not on the form', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    attempt.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Service Unavailable'),
    )
    const { onSignedIn } = mount('tx_1')

    await submit()

    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        messages.app.errors.service_unavailable,
      )
    })
    expect(console.error).toHaveBeenCalledWith('[report]', {
      code: 'SERVICE_UNAVAILABLE',
      name: 'ApiError',
      statusCode: 503,
    })
    expect(
      screen.queryByText(messages.app.errors.service_unavailable),
    ).toBeNull()
    expect(onSignedIn).not.toHaveBeenCalled()
  })

  it('hands each other way in up to the route', async () => {
    const user = userEvent.setup()
    const route = mount('tx_1')

    await user.click(
      screen.getByRole('button', {
        name: copy.forgotPassword,
      }),
    )
// turystack:if sign_up_form
    await user.click(
      await screen.findByRole('button', {
        name: copy.signUp,
      }),
    )
// turystack:end
// turystack:if sign_in_code
    await user.click(
      screen.getByRole('button', {
        name: copy.useCode,
      }),
    )
// turystack:end

    expect(route.onForgotPassword).toHaveBeenCalledTimes(1)
// turystack:if sign_up_form
    expect(route.onSignUp).toHaveBeenCalledTimes(1)
// turystack:end
// turystack:if sign_in_code
    expect(route.onUseCode).toHaveBeenCalledTimes(1)
// turystack:end
    expect(attempt).not.toHaveBeenCalled()
  })

// turystack:if sign_up_form
  it('offers no sign-up when the client that asked opens none', () => {
    mount('tx_1', vi.fn(), 'internal')

    expect(
      screen.getByRole('button', {
        name: copy.submit,
      }),
    ).toBeDefined()
    expect(
      screen.queryByRole('button', {
        name: copy.signUp,
      }),
    ).toBeNull()
    expect(screen.queryByText(copy.noAccount)).toBeNull()
  })

// turystack:end
  it('has no accessibility violations, with a refusal on the form @axe-clean', async () => {
    attempt.mockRejectedValue(
      apiFailure(401, 'iam.invalid_credentials', 'Invalid credentials'),
    )
    const { container } = mount('tx_1')

    await submit()
    await screen.findByText(messages.iam.errors.invalid_credentials)

    expect(await axe(container)).toHaveNoViolations()
  })
})
