// turystack:file-if notice_in_app
import { describe, expect, it, vi } from 'vitest'

import { quietly } from '@/support/read-freshness/read-freshness.js'

describe('quietly', () => {
  it('leaves what is on screen free while the new reading arrives', () => {
    expect(
      quietly({
        data: 1,
        refreshing: true,
        retry: vi.fn(),
        status: 'success',
      }),
    ).toMatchObject({
      data: 1,
      refreshing: false,
    })
  })

  it('changes nothing in the other outcomes', () => {
    const pending = {
      retry: vi.fn(),
      status: 'pending',
    } as const

    expect(quietly(pending)).toBe(pending)
  })
})
