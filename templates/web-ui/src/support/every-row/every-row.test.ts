import { describe, expect, it, vi } from 'vitest'

import { everyRow } from '@/support/every-row/every-row.js'

describe('everyRow', () => {
  it('reads by cursor until the last page, in order', async () => {
    const read = vi
      .fn()
      .mockResolvedValueOnce({
        data: [
          'first',
        ],
        meta: {
          has_more: true,
          mode: 'cursor',
          next_cursor: 'cur_2',
        },
      })
      .mockResolvedValueOnce({
        data: [
          'second',
        ],
        meta: {
          has_more: false,
          mode: 'cursor',
        },
      })

    await expect(everyRow(read)).resolves.toEqual([
      'first',
      'second',
    ])
    expect(read.mock.calls).toEqual([
      [
        {
          limit: 50,
        },
      ],
      [
        {
          limit: 50,
          next_cursor: 'cur_2',
        },
      ],
    ])
  })

  it('reads by number until the last page', async () => {
    const read = vi.fn(async ({ page = 1 }: { page?: number }) => ({
      data: [
        page,
      ],
      meta: {
        mode: 'page' as const,
        page,
        total_pages: 3,
      },
    }))

    await expect(everyRow(read)).resolves.toEqual([
      1,
      2,
      3,
    ])
  })

  it('answers the failure of any page', async () => {
    const refusal = new Error('offline')

    await expect(everyRow(vi.fn().mockRejectedValue(refusal))).rejects.toBe(
      refusal,
    )
  })
})
