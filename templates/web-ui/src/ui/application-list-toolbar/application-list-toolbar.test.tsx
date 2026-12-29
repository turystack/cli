import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FilterChip } from '@turystack/react-ui'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { renderWithProviders } from '@turystack/react-testing'

import { ApplicationListToolbar } from '@/ui/application-list-toolbar/application-list-toolbar.js'

function mount(term?: string) {
  const onTermChange = vi.fn()
  const onClear = vi.fn()
  const view = renderWithProviders(
    <ApplicationListToolbar
      onClear={onClear}
      onTermChange={onTermChange}
      searchLabel="Search people"
      searchPlaceholder="Search by name or email"
      term={term}
    >
      <FilterChip
        label="Status"
        onRemove={vi.fn()}
        value="Active"
      />
    </ApplicationListToolbar>,
  )

  return {
    ...view,
    onClear,
    onTermChange,
  }
}

describe('ApplicationListToolbar', () => {
  it('keeps the search open, saying what it searches, above the filters', () => {
    mount('ana')

    const search = screen.getByRole('textbox', {
      name: 'Search people',
    })

    expect(search).toHaveProperty('value', 'ana')
    expect(search.getAttribute('placeholder')).toBe('Search by name or email')
    expect(screen.getAllByText(/Status/u).length).toBeGreaterThan(0)
  })

  it('hands the term typed up, and nothing for a blank box', async () => {
    const user = userEvent.setup()
    const { onTermChange } = mount('a')
    const search = screen.getByRole('textbox', {
      name: 'Search people',
    })

    await user.type(search, 'na')

    await vi.waitFor(() => {
      expect(onTermChange).toHaveBeenCalledWith('ana')
    })

    await user.clear(search)

    await vi.waitFor(() => {
      expect(onTermChange).toHaveBeenLastCalledWith(undefined)
    })
  })

  it('clears the filters from the bar', async () => {
    const { onClear } = mount()

    await userEvent.setup().click(
      screen.getByTestId('filter-bar-clear'),
    )

    expect(onClear).toHaveBeenCalled()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    expect(await axe(container)).toHaveNoViolations()
  })
})
