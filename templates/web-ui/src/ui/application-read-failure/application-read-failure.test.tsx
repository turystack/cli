import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { apiFailure, renderWithProviders } from '@turystack/react-testing'

import { reportError } from '@/support/report-error/report-error.js'
import { messages } from '@/support/test/messages.js'
import { ApplicationReadFailure } from '@/ui/application-read-failure/application-read-failure.js'

vi.mock('@/support/report-error/report-error.js', () => ({
  reportError: vi.fn(),
}))

describe('ApplicationReadFailure', () => {
  it('says why in the words of the code, and asks again on request', async () => {
    const retry = vi.fn()

    renderWithProviders(
      <ApplicationReadFailure
        error={apiFailure(404, 'iam.user_not_found', 'Not found')}
        onRetry={retry}
      />,
    )

    expect(screen.getByText(messages.app.readFailed)).toBeDefined()
    expect(screen.getByText(messages.iam.errors.user_not_found)).toBeDefined()
    await userEvent.setup().click(
      screen.getByRole('button', {
        name: messages.app.actions.tryAgain,
      }),
    )
    expect(retry).toHaveBeenCalledTimes(1)
    expect(reportError).not.toHaveBeenCalled()
  })

  it('reports a failure nobody expected, once', () => {
    const failure = apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable')

    renderWithProviders(
      <ApplicationReadFailure
        error={failure}
        onRetry={vi.fn()}
      />,
    )

    expect(reportError).toHaveBeenCalledWith(failure)
  })
})
