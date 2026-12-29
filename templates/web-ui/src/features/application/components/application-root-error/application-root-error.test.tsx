import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'

import { messages } from '@/support/test/messages.js'

import { ApplicationRootError } from '@/features/application/components/application-root-error/application-root-error.js'

describe('ApplicationRootError', () => {
  it('reports what broke and offers a way back, in the generic words', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const reset = vi.fn()

    renderWithProviders(
      <ApplicationRootError
        error={apiFailure(
          500,
          'INTERNAL_SERVER_ERROR',
          'Internal Server Error',
        )}
        reset={reset}
      />,
    )

    expect(screen.getByText(messages.app.errors.unexpected)).toBeDefined()
    expect(console.error).toHaveBeenCalledWith('[report]', {
      code: 'INTERNAL_SERVER_ERROR',
      name: expect.any(String),
      statusCode: 500,
    })

    await userEvent.setup().click(
      screen.getByRole('button', {
        name: messages.app.actions.tryAgain,
      }),
    )

    expect(reset).toHaveBeenCalledTimes(1)
  })
})
