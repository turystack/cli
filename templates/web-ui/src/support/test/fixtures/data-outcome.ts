import type { DataOutcome } from '@turystack/react-hooks'
import { vi } from 'vitest'

/**
 * A read in each of its outcomes, as the app derives it and hands it down.
 * `retry` is a mock, so a spec asserts the retry asked for the read again.
 */
export function pendingOutcome<Data>(): DataOutcome<Data> {
  return {
    retry: vi.fn(),
    status: 'pending',
  }
}

export function emptyOutcome<Data>(): DataOutcome<Data> {
  return {
    retry: vi.fn(),
    status: 'empty',
  }
}

export function successOutcome<Data>(data: Data): DataOutcome<Data> {
  return {
    data,
    refreshing: false,
    retry: vi.fn(),
    status: 'success',
  }
}

export function failedOutcome<Data>(error: unknown): DataOutcome<Data> {
  return {
    error,
    retry: vi.fn(),
    status: 'error',
  }
}

export function deniedOutcome<Data>(reason: string): DataOutcome<Data> {
  return {
    reason,
    retry: vi.fn(),
    status: 'denied',
  }
}

export function notFoundOutcome<Data>(reason: string): DataOutcome<Data> {
  return {
    reason,
    retry: vi.fn(),
    status: 'not_found',
  }
}
