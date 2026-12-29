import { describe, expect, it, vi } from 'vitest'

import { apiFailure, renderHookWithProviders } from '@turystack/react-testing'
import { toast } from '@turystack/react-ui'

import { useSubmitFailure } from './use-submit-failure'
import messages from '@/i18n/__BASE_LOCALE__/index'

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
  },
}))

describe('useSubmitFailure', () => {
  it('hands a refusal to the form, in the words of its code', () => {
    const onRefused = vi.fn()
    const { result } = renderHookWithProviders(() =>
      useSubmitFailure(onRefused),
    )

    result.current(
      apiFailure(401, 'iam.invalid_credentials', 'Invalid credentials'),
    )

    expect(onRefused).toHaveBeenCalledWith(
      messages.iam.errors.invalid_credentials,
    )
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('reports a failure nobody expected and says it in a toast', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const onRefused = vi.fn()
    const { result } = renderHookWithProviders(() =>
      useSubmitFailure(onRefused),
    )

    result.current(apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'))

    expect(toast.error).toHaveBeenCalledWith(
      messages.app.errors.service_unavailable,
    )
    expect(console.error).toHaveBeenCalledWith('[report]', {
      code: 'SERVICE_UNAVAILABLE',
      name: expect.any(String),
      statusCode: 503,
    })
    expect(onRefused).not.toHaveBeenCalled()
  })
})
