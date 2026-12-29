import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { RolesToolbar } from './roles-toolbar'
import messages from '@/i18n/__BASE_LOCALE__/index'
import { renderWithProviders } from '@turystack/react-testing'

const copy = messages.iam.roles

function mount(search = {}) {
  const onSearchChange = vi.fn()

  renderWithProviders(
    <RolesToolbar
      onSearchChange={onSearchChange}
      search={search}
    />,
  )

  return onSearchChange
}

describe('the roles toolbar', () => {
  it('keeps the search open saying what it searches, with the kind filter under it', () => {
    mount({
      kind: 'organization',
    })

    expect(
      screen
        .getByRole('textbox', {
          name: copy.search,
        })
        .getAttribute('placeholder'),
    ).toBe(copy.searchPlaceholder)
    expect(screen.getByText(copy.custom)).toBeDefined()
  })

  it('filters by kind, back to the first page, and clears it', async () => {
    const user = userEvent.setup()
    const onSearchChange = mount({
      page: '2',
    })

    await user.click(
      screen.getByRole('button', {
        name: new RegExp(copy.kindLabel, 'u'),
      }),
    )
    await user.click(
      await screen.findByRole('checkbox', {
        name: copy.builtIn,
      }),
    )

    expect(onSearchChange).toHaveBeenCalledWith({
      kind: 'environment',
      page: undefined,
    })
  })

  it('searches by the name typed', async () => {
    const onSearchChange = mount()

    await userEvent.setup().type(
      screen.getByRole('textbox', {
        name: copy.search,
      }),
      'sup',
    )

    await vi.waitFor(() => {
      expect(onSearchChange).toHaveBeenCalledWith({
        page: undefined,
        search: 'sup',
      })
    })
  })
})
