import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { renderWithProviders } from '@turystack/react-testing'

import { AuthHeading } from './auth-heading'

describe('AuthHeading', () => {
  it('names the screen in its one heading, with the line under it', () => {
    renderWithProviders(
      <AuthHeading
        description="Continue to your account"
        title="Sign in"
      />,
    )

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Sign in',
      }),
    ).toBeDefined()
    expect(
      screen.getByText('Continue to your account'),
    ).toBeDefined()
  })

  it('leaves the line out when there is none', () => {
    const { container } = renderWithProviders(<AuthHeading title="Sign in" />)

    expect(container.textContent).toBe('Sign in')
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = renderWithProviders(<AuthHeading title="Sign in" />)

    expect(await axe(container)).toHaveNoViolations()
  })
})
