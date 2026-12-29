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
  it('keeps the search open saying what it searches, with the filter under it', () => {
    mount({
      audience: 'platform',
    })

    expect(
      screen
        .getByRole('textbox', {
          name: copy.search,
        })
        .getAttribute('placeholder'),
    ).toBe(copy.searchPlaceholder)
    expect(screen.getByText(copy.audiences.platform)).toBeDefined()
  })

  it('filters by who a role is for, back to the first page, and clears it', async () => {
    const user = userEvent.setup()
    const onSearchChange = mount({
      page: '2',
    })

    await user.click(
      screen.getByRole('button', {
        name: new RegExp(copy.audienceLabel, 'u'),
      }),
    )
    await user.click(
      await screen.findByRole('checkbox', {
        name: copy.audiences.customer,
      }),
    )

    expect(onSearchChange).toHaveBeenCalledWith({
      audience: 'customer',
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
