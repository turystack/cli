// turystack:file-if company && sign_up_email_code || company && sign_up_form && sign_up_phone_code || company && open_sign_up && sign_in_social
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { renderWithProviders } from '@turystack/react-testing'

import { AccountExisted } from './account-existed'
import messages from '@/i18n/__BASE_LOCALE__/index'

const copy = messages.app.accountExisted

describe('AccountExisted', () => {
  it('says the account already existed, and goes on when asked @axe-clean', async () => {
    const onContinue = vi.fn()
    const { container } = renderWithProviders(
      <AccountExisted onContinue={onContinue} />,
    )

    expect(screen.getByText(copy.title)).toBeDefined()
    expect(await axe(container)).toHaveNoViolations()

    await userEvent.setup().click(
      screen.getByRole('button', {
        name: copy.continue,
      }),
    )

    expect(onContinue).toHaveBeenCalledTimes(1)
  })

  it('goes on by itself before the sign-in it holds ends', () => {
    vi.useFakeTimers()

    const onContinue = vi.fn()

    renderWithProviders(<AccountExisted onContinue={onContinue} />)

    act(() => {
      vi.advanceTimersByTime(30_000)
    })

    expect(onContinue).toHaveBeenCalledTimes(1)
  })
})
