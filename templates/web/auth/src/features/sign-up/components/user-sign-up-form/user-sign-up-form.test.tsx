// turystack:file-if sign_up_form
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
// turystack:if sign_up_email_code || sign_up_phone_code
import { beforeEach, describe, expect, it, vi } from 'vitest'
// turystack:else
import { describe, expect, it, vi } from 'vitest'
// turystack:end
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import { toast } from '@turystack/react-ui'

import { UserSignUpForm } from './user-sign-up-form'
import { brand } from '__SCOPE__/brand'
import { answerWith } from '__SCOPE__/web-ui/testing'
// turystack:if sign_up_email_code || sign_up_phone_code
import { sendCode } from '@/~sdk/session/send-code'
// turystack:end
import { signUp } from '@/~sdk/user/sign-up'
import messages from '@/i18n/__BASE_LOCALE__/index'
// turystack:if sign_up_email_code || sign_up_phone_code
import { makeCodeDispatch } from '@/support/test/fixtures/code-dispatch'
// turystack:end

const attempt = vi.fn()
// turystack:if sign_up_email_code || sign_up_phone_code
const send = vi.fn()
// turystack:end

// turystack:if sign_up_email_code || sign_up_phone_code
answerWith(sendCode, send)

// turystack:end
answerWith(signUp, attempt)

vi.mock('@/support/browser-time-zone/browser-time-zone', () => ({
  browserTimeZone: () => 'America/Sao_Paulo',
}))

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
  },
}))

const copy = messages.iam.signUp

const person = {
  // turystack:if email_required
  email: 'ana@acme.test',
  // turystack:end
  name: 'Ana Ribeiro',
  // turystack:if company
  organization_name: 'Ribeiro Turismo',
  // turystack:end
// turystack:if sign_in_password
  password: 'Lagoa-Azul-Serena-42',
// turystack:end
  // turystack:if phone_required
  phone: '+5511998877665',
  // turystack:end
}
// turystack:if sign_up_email_code || sign_up_phone_code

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

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', NoResize)
  document.elementFromPoint = nothingThere
  send.mockReset()
  send.mockImplementation(() => Promise.resolve(makeCodeDispatch()))
})
// turystack:end

function mount(transactionId: string) {
  const onSignedIn = vi.fn()
  const onSignIn = vi.fn()
  const view = renderWithProviders(
    <UserSignUpForm
      clientId="__PRODUCT_APP__"
      onSignedIn={onSignedIn}
      onSignIn={onSignIn}
      transactionId={transactionId}
    />,
  )

  return {
    container: view.container,
    onSignedIn,
    onSignIn,
  }
}

async function fill(values: Partial<typeof person> = person) {
  const user = userEvent.setup()

  await screen.findByRole('button', {
    name: copy.submit,
  })

  if (values.name) {
    await user.type(
      screen.getByRole('textbox', {
        name: copy.name.label,
      }),
      values.name,
    )
  }

  // turystack:if email_required
  if (values.email) {
    await user.type(
      screen.getByRole('textbox', {
        name: copy.email.label,
      }),
      values.email,
    )
  }

  // turystack:end
  // turystack:if phone_required
  if (values.phone) {
    await user.type(
      screen.getByRole('textbox', {
        name: copy.phone.label,
      }),
      values.phone,
    )
  }

  // turystack:end
  // turystack:if company
  if (values.organization_name) {
    await user.type(
      screen.getByRole('textbox', {
        name: copy.organization.label,
      }),
      values.organization_name,
    )
  }

  // turystack:end
// turystack:if sign_in_password
  if (values.password) {
    await user.type(screen.getByLabelText(copy.password.label), values.password)
  }

// turystack:end
  await user.click(
    screen.getByRole('button', {
      name: copy.submit,
    }),
  )
}

// turystack:if sign_up_email_code || sign_up_phone_code
/** The details, then the code sent to each contact. */
async function openAccount() {
  const user = userEvent.setup()

  await fill()
  // turystack:if sign_up_email_code
  await user.type(
    await screen.findByRole('textbox', {
      name: copy.code.email,
    }),
    '482913',
  )
  // turystack:end
  // turystack:if sign_up_phone_code
  await user.type(
    await screen.findByRole('textbox', {
      name: copy.code.phone,
    }),
    '482913',
  )
  // turystack:end
  await user.click(
    screen.getByRole('button', {
      name: copy.code.submit,
    }),
  )
}

// turystack:end
describe('the sign-up form', () => {
  it('asks for the application when there is no transaction', () => {
    mount('')

    expect(
      screen.getByText(messages.iam.signIn.missingTransaction),
    ).toBeDefined()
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

  // turystack:if company
  it('shows an example of each format, and what an organization is', async () => {
  // turystack:else
  it('shows an example of each format', async () => {
  // turystack:end
    mount('tx_1')

    const name = await screen.findByRole('textbox', {
      name: copy.name.label,
    })

    expect(name.getAttribute('placeholder')).toBe(copy.name.placeholder)
    // turystack:if email_required
    expect(
      screen
        .getByRole('textbox', {
          name: copy.email.label,
        })
        .getAttribute('placeholder'),
    ).toBe(copy.email.placeholder)
    // turystack:end
    // turystack:if phone_required
    expect(
      screen
        .getByRole('textbox', {
          name: copy.phone.label,
        })
        .getAttribute('placeholder'),
    ).toBe(copy.phone.placeholder)
    // turystack:end
    // turystack:if company
    expect(
      screen
        .getByRole('textbox', {
          name: copy.organization.label,
        })
        .getAttribute('placeholder'),
    ).toBe(copy.organization.placeholder)
    // turystack:end
// turystack:if sign_in_password
    expect(
      screen.getByLabelText(copy.password.label).getAttribute('placeholder'),
    ).toBe(copy.password.placeholder)
    // The strength meter stands where the rules were.
    expect(screen.queryByText(copy.password.hint)).toBeNull()
// turystack:end
    // turystack:if company
    // The explanation of an organization is the field's own description.
    expect(
      screen.getByRole('textbox', {
        description: new RegExp(copy.organization.tooltip),
        name: copy.organization.label,
      }),
    ).toBeDefined()
    // turystack:end
  })

  it('creates the account with every field the API requires, and hands the redirect up', async () => {
    attempt.mockResolvedValue({
      next_action: {
        type: 'redirect',
        url: 'http://__PRODUCT_APP__.__PROJECT__.localhost:1356/callback?code=abc',
      },
    })
    const { onSignedIn } = mount('tx_1')

    // turystack:if sign_up_email_code || sign_up_phone_code
    await openAccount()
    // turystack:else
    await fill()
    // turystack:end

    await vi.waitFor(() => {
      expect(attempt.mock.calls[0]?.[0].body).toEqual({
        ...person,
        // turystack:if sign_up_email_code
        email_code: '482913',
        // turystack:end
        // turystack:if sign_up_phone_code
        phone_code: '482913',
        // turystack:end
        time_zone: 'America/Sao_Paulo',
        transaction_id: 'tx_1',
      })
    })
    await vi.waitFor(() => {
      expect(onSignedIn).toHaveBeenCalledWith(
        'http://__PRODUCT_APP__.__PROJECT__.localhost:1356/callback?code=abc',
      )
    })
  })

  // turystack:if sign_up_email_code || sign_up_phone_code
  it('sends a code to each contact, and keeps what was typed when the person goes back', async () => {
    const user = userEvent.setup()

    mount('tx_1')
    await fill()
    await user.click(
      await screen.findByRole('button', {
        name: copy.code.back,
      }),
    )

    expect(send.mock.calls.map(([request]) => request.body)).toEqual([
      // turystack:if sign_up_email_code
      {
        __IDENTIFIER__: 'ana@acme.test',
        purpose: 'sign_up',
        transaction_id: 'tx_1',
      },
      // turystack:end
      // turystack:if sign_up_phone_code
      {
        __IDENTIFIER__: '+5511998877665',
        purpose: 'sign_up',
        transaction_id: 'tx_1',
      },
      // turystack:end
    ])
    expect(attempt).not.toHaveBeenCalled()
    expect(
      screen
        .getByRole('textbox', {
          name: copy.name.label,
        })
        .getAttribute('value'),
    ).toBe('Ana Ribeiro')
  })

  // turystack:end
  it('says what is wrong with each field before asking the API', async () => {
    mount('tx_1')

    await fill({
      // turystack:if email_required
      email: 'not-an-email',
      // turystack:end
// turystack:if sign_in_password
      password: 'short',
// turystack:end
    })

    expect(await screen.findByText(copy.name.invalid)).toBeDefined()
    // turystack:if email_required
    expect(screen.getByText(copy.email.invalid)).toBeDefined()
    // turystack:end
    // turystack:if phone_required
    expect(screen.getByText(copy.phone.invalid)).toBeDefined()
    // turystack:end
    // turystack:if company
    expect(screen.getByText(copy.organization.invalid)).toBeDefined()
    // turystack:end
// turystack:if sign_in_password
    expect(screen.getByText(copy.password.hint)).toBeDefined()
// turystack:end
    expect(attempt).not.toHaveBeenCalled()
  })

  it('shows a refusal in its own words and stays on the form', async () => {
    attempt.mockRejectedValue(
      apiFailure(409, 'iam.already_registered', 'Already registered'),
    )
    const { onSignedIn } = mount('tx_1')

    // turystack:if sign_up_email_code || sign_up_phone_code
    await openAccount()
    // turystack:else
    await fill()
    // turystack:end

    expect(
      await screen.findByText(messages.iam.errors.already_registered),
    ).toBeDefined()
    expect(onSignedIn).not.toHaveBeenCalled()
  })

  it('reports a failure nobody expected and says it in a toast, not on the form', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    attempt.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Service Unavailable'),
    )

    mount('tx_1')
    // turystack:if sign_up_email_code || sign_up_phone_code
    await openAccount()
    // turystack:else
    await fill()
    // turystack:end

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
  })

  it('hands the way back to sign-in up to the route', async () => {
    const user = userEvent.setup()
    const { onSignIn } = mount('tx_1')

    await user.click(
      await screen.findByRole('button', {
        name: copy.signIn,
      }),
    )

    expect(onSignIn).toHaveBeenCalledTimes(1)
  })

  it('has no accessibility violations, with a refusal on the form @axe-clean', async () => {
    attempt.mockRejectedValue(
      apiFailure(409, 'iam.already_registered', 'Already registered'),
    )
    const { container } = mount('tx_1')

    // turystack:if sign_up_email_code || sign_up_phone_code
    await openAccount()
    // turystack:else
    await fill()
    // turystack:end
    await screen.findByText(messages.iam.errors.already_registered)

    expect(await axe(container)).toHaveNoViolations()
  })
})
