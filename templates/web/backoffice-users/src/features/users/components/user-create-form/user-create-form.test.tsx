// turystack:file-if customer_by_team
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import { toast } from '@turystack/react-ui'

import { makeUser } from '@/support/test/fixtures/users'

import { UserCreateForm } from './user-create-form'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { createUser } from '@/~sdk/user/create-user'
import messages from '@/i18n/__BASE_LOCALE__/index'

const send = vi.fn()

answerWith(createUser, send)

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const copy = messages.iam.people.newCustomer

async function fill(user: ReturnType<typeof userEvent.setup>) {
// turystack:if email_required
  await user.type(
    screen.getByRole('textbox', {
      name: copy.email,
    }),
    'bia@acme.test',
  )
// turystack:end
// turystack:if phone_required
  await user.type(
    screen.getByRole('textbox', {
      name: copy.phone.label,
    }),
    '+5511987654321',
  )
// turystack:end
  await user.type(
    screen.getByRole('textbox', {
      name: copy.name,
    }),
    'Bia Souza{Enter}',
  )
}

describe('UserCreateForm', () => {
  it('registers the customer with the contacts typed, and hands the account up', async () => {
    const onCreated = vi.fn()
    const userCreated = makeUser()

    send.mockResolvedValue(userCreated)

    renderWithProviders(<UserCreateForm onCreated={onCreated} />)
    await fill(userEvent.setup())

    await vi.waitFor(() => {
      expect(send).toHaveBeenCalledWith({
        body: {
// turystack:if email_required
          email: 'bia@acme.test',
// turystack:end
          name: 'Bia Souza',
// turystack:if phone_required
          phone: '+5511987654321',
// turystack:end
        },
      })
    })
    expect(onCreated).toHaveBeenCalledWith(userCreated)
  })

  it('puts a contact another account holds next to the contact', async () => {
// turystack:if email_required
    send.mockRejectedValue(apiFailure(409, 'iam.email_taken', 'Taken'))
// turystack:else
    send.mockRejectedValue(apiFailure(409, 'iam.phone_taken', 'Taken'))
// turystack:end

    renderWithProviders(<UserCreateForm />)
    await fill(userEvent.setup())

    expect(
      await screen.findByText(
// turystack:if email_required
        messages.iam.errors.email_taken,
// turystack:else
        messages.iam.errors.phone_taken,
// turystack:end
      ),
    ).toBeDefined()
  })

  it('says a refusal about the account itself above the form', async () => {
    send.mockRejectedValue(apiFailure(403, 'access.forbidden', 'Forbidden'))

    renderWithProviders(<UserCreateForm />)
    await fill(userEvent.setup())

    expect(
      await screen.findByText(messages.access.errors.forbidden),
    ).toBeDefined()
  })

  it('says a failure nobody expected in a toast, and reports it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    send.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )

    renderWithProviders(<UserCreateForm />)
    await fill(userEvent.setup())

    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(copy.notCreated, {
        description: messages.app.errors.service_unavailable,
      })
    })
  })

  it('asks for what is missing, without asking the API', async () => {
    renderWithProviders(<UserCreateForm />)

    await userEvent.setup().click(
      screen.getByRole('button', {
        name: copy.submit,
      }),
    )

    expect(await screen.findByText(copy.nameRequired)).toBeDefined()
// turystack:if email_required
    expect(screen.getByText(copy.emailInvalid)).toBeDefined()
// turystack:end
// turystack:if phone_required
    expect(screen.getByText(copy.phone.invalid)).toBeDefined()
// turystack:end
    expect(send).not.toHaveBeenCalled()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = renderWithProviders(<UserCreateForm />)

    expect(await axe(container)).toHaveNoViolations()
  })
})
