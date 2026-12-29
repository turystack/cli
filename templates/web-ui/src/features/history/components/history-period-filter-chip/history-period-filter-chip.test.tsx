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

import { HistoryPeriodFilterChip } from '@/features/history/components/history-period-filter-chip/history-period-filter-chip.js'

const copy = messages.audit

function mount(selection?: string) {
  const onSelectionChange = vi.fn()
  const view = renderWithProviders(
    <HistoryPeriodFilterChip
      onSelectionChange={onSelectionChange}
      selection={selection}
    />,
  )

  return {
    ...view,
    onSelectionChange,
  }
}

describe('HistoryPeriodFilterChip', () => {
  it('hands the period up counted from now, so a link stays true', async () => {
    const user = userEvent.setup()
    const { onSelectionChange } = mount()

    await user.click(
      screen.getByRole('button', {
        name: new RegExp(copy.period, 'u'),
      }),
    )
    await user.click(
      await screen.findByRole('radio', {
        name: copy.periods.week,
      }),
    )

    expect(onSelectionChange).toHaveBeenCalledWith('>=now-7d')
  })

  it('says the period in words, and removes it', async () => {
    const user = userEvent.setup()
    const { onSelectionChange } = mount('>=now-30d')
    const labels = renderHookWithProviders(() => useComponentMessages()).result
      .current

    expect(screen.getByText(copy.periods.month)).toBeDefined()

    await user.click(
      screen.getByRole('button', {
        name: labels.filterChip.remove(copy.period),
      }),
    )

    expect(onSelectionChange).toHaveBeenCalledWith(undefined)
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    expect(await axe(container)).toHaveNoViolations()
  })
})
