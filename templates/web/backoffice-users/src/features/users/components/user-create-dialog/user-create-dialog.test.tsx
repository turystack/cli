// turystack:file-if customer_by_team
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { useComponentMessages } from '@turystack/react-i18n'
import {
  renderHookWithProviders,
  renderWithProviders,
} from '@turystack/react-testing'
import { toast } from '@turystack/react-ui'

import { makeUser } from '@/support/test/fixtures/users'

import { UserCreateDialog } from './user-create-dialog'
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

function mount() {
  const onClose = vi.fn()

  renderWithProviders(<UserCreateDialog onClose={onClose} open />)

  return onClose
}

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

describe('UserCreateDialog', () => {
  it('closes at once with nothing typed', async () => {
    const onClose = mount()

    await userEvent.setup().click(
      await screen.findByRole('button', {
        name: copy.cancel,
      }),
    )

    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1)
    })
  })

  it('asks before closing with a name typed', async () => {
    const unsaved = renderHookWithProviders(() => useComponentMessages()).result
      .current.unsaved
    const user = userEvent.setup()
    const onClose = mount()

    await user.type(
      await screen.findByRole('textbox', {
        name: copy.name,
      }),
      'Bia',
    )
    await user.click(
      screen.getByRole('button', {
        name: copy.cancel,
      }),
    )

    expect(await screen.findByText(unsaved.title)).toBeDefined()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes and says so once the account is created', async () => {
    send.mockResolvedValue(
      makeUser({
        name: 'Bia Souza',
      }),
    )

    const onClose = mount()

    await screen.findByRole('dialog', {
      name: copy.title,
    })
    await fill(userEvent.setup())

    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1)
    })
    expect(toast.success).toHaveBeenCalledWith(
      copy.created.replace('{name}', 'Bia Souza'),
    )
  })

  it('holds no form while closed', () => {
    renderWithProviders(<UserCreateDialog onClose={vi.fn()} open={false} />)

    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
