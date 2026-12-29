import { describe, expect, it, vi } from 'vitest'

import { apiFailure, networkFailure } from '@turystack/react-testing'

import { reportError } from '@/support/report-error/report-error.js'

describe('reportError', () => {
  it('reports the code and the status of a refusal, never its message', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)

    reportError(
      apiFailure(
        500,
        'INTERNAL_SERVER_ERROR',
        'provider refused key sk_test_123',
      ),
    )

    expect(console.error).toHaveBeenCalledWith('[report]', {
      code: 'INTERNAL_SERVER_ERROR',
      name: expect.any(String),
      statusCode: 500,
    })
  })

  it('reports a failure with no answer by its kind alone', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)

    reportError(new TypeError('Failed to fetch'))
    reportError('offline')
    reportError(networkFailure())

    expect(console.error).toHaveBeenNthCalledWith(1, '[report]', {
      code: undefined,
      name: 'TypeError',
      statusCode: undefined,
    })
    expect(console.error).toHaveBeenNthCalledWith(2, '[report]', {
      code: undefined,
      name: 'string',
      statusCode: undefined,
    })
    // The client's own code (`ERR_NETWORK`) is not a catalogue code.
    expect(console.error).toHaveBeenNthCalledWith(3, '[report]', {
      code: undefined,
      name: expect.any(String),
      statusCode: undefined,
    })
  })
})
