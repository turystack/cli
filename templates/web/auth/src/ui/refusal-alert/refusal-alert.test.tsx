import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { renderWithProviders } from '@turystack/react-testing'

import { RefusalAlert } from './refusal-alert'
import messages from '@/i18n/__BASE_LOCALE__/index'

describe('RefusalAlert', () => {
  it('draws nothing without a refusal', () => {
    renderWithProviders(<RefusalAlert />)

    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('says the refusal alone while the sign-in goes on', () => {
    renderWithProviders(<RefusalAlert message="Wrong code." />)

    expect(screen.getByRole('alert').textContent).toBe('Wrong code.')
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('offers a new sign-in once this one ended @axe-clean', async () => {
    const onSignInAgain = vi.fn()
    const { container } = renderWithProviders(
      <RefusalAlert
        message="This sign-in ended."
        onSignInAgain={onSignInAgain}
      />,
    )

    expect(await axe(container)).toHaveNoViolations()

    await userEvent.setup().click(
      screen.getByRole('button', {
        name: messages.app.actions.signInAgain,
      }),
    )

    expect(onSignInAgain).toHaveBeenCalledTimes(1)
  })
// turystack:if company && sign_up_form

  it('offers an account to who has no access to the app', async () => {
    const onSignUp = vi.fn()

    renderWithProviders(
      <RefusalAlert message="No access." onSignUp={onSignUp} />,
    )

    await userEvent.setup().click(
      screen.getByRole('button', {
        name: messages.app.actions.createAccount,
      }),
    )

    expect(onSignUp).toHaveBeenCalledTimes(1)
  })
// turystack:end
})
