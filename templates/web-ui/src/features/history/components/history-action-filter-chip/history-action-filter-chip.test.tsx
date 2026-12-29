// turystack:file-if audit
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { useComponentMessages } from '@turystack/react-i18n'
import {
  renderHookWithProviders,
  renderWithProviders,
} from '@turystack/react-testing'

import { messages } from '@/support/test/messages.js'

import { HistoryActionFilterChip } from '@/features/history/components/history-action-filter-chip/history-action-filter-chip.js'
import { HISTORY_ACTIONS } from '@/features/history/support/history/history.constants.js'

const copy = messages.audit

function mount(selection?: string) {
  const onSelectionChange = vi.fn()
  const view = renderWithProviders(
    <HistoryActionFilterChip
      actions={HISTORY_ACTIONS}
      onSelectionChange={onSelectionChange}
      selection={selection}
    />,
  )

  return {
    ...view,
    onSelectionChange,
  }
}

describe('HistoryActionFilterChip', () => {
  it('hands the action picked up, written with the codec', async () => {
    const user = userEvent.setup()
    const { onSelectionChange } = mount()

    await user.click(
      screen.getByRole('button', {
        name: new RegExp(copy.actionColumn, 'u'),
      }),
    )
    await user.click(
      await screen.findByRole('combobox', {
        name: copy.actionColumn,
      }),
    )
    await user.click(
      await screen.findByRole('option', {
        name: copy.actions.role_deleted,
      }),
    )

    expect(onSelectionChange).toHaveBeenCalledWith('role_deleted')
  })

  it('names the only action chosen, and counts several', () => {
    const { unmount } = mount('role_updated')

    expect(screen.getByText(copy.actions.role_updated)).toBeDefined()

    unmount()
    mount('role_updated,role_deleted')

    expect(screen.getByText(/^2 /u)).toBeDefined()
  })

  it('removes the filter', async () => {
    const user = userEvent.setup()
    const { onSelectionChange } = mount('role_updated')
    const labels = renderHookWithProviders(() => useComponentMessages()).result
      .current

    await user.click(
      screen.getByRole('button', {
        name: labels.filterChip.remove(copy.actionColumn),
      }),
    )

    expect(onSelectionChange).toHaveBeenCalledWith(undefined)
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    expect(await axe(container)).toHaveNoViolations()
  })
})
