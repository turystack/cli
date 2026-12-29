import { renderHookWithProviders } from '@turystack/react-testing'
import { describe, expect, it, vi } from 'vitest'

import { useRowActionsColumn } from '@/hooks/use-row-actions-column/use-row-actions-column.js'
import { messages } from '@/support/test/messages.js'

describe('useRowActionsColumn', () => {
  it('names the column "Options" and centres the row menu, pinned to the right', () => {
    const render = vi.fn()
    const { result } = renderHookWithProviders(() => useRowActionsColumn(render))

    expect(result.current).toMatchObject({
      align: 'center',
      fixedWidth: true,
      key: 'actions',
      label: messages.app.actions.column,
      sticky: 'right',
    })
    expect(result.current.selector).toBe(render)
  })
})
