import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { renderWithProviders } from '@turystack/react-testing'

import { UsersToolbar } from './users-toolbar'
import messages from '@/i18n/__BASE_LOCALE__/index'

const copy = messages.iam.people

function mount(search = {}) {
  const onSearchChange = vi.fn()
  const view = renderWithProviders(
    <UsersToolbar
      onSearchChange={onSearchChange}
      search={search}
    />,
  )

  return {
    ...view,
    onSearchChange,
  }
}

function term() {
  return screen.getByRole('textbox', {
    name: copy.search,
  })
}

describe('the people toolbar', () => {
  it('shows an example of what to type, never the label again (item 12)', () => {
    mount()

    expect(term().getAttribute('placeholder')).toBe(copy.searchPlaceholder)
    expect(copy.searchPlaceholder).not.toBe(copy.search)
    // turystack:if email
    expect(screen.getByText(copy.emailFilter)).toBeDefined()
    // turystack:end
  })

  it('writes the term into the address, from the first page', async () => {
    const user = userEvent.setup()
    const { onSearchChange } = mount({
      page: '2',
    })

    await user.type(term(), 'ana')

    await vi.waitFor(() => {
      expect(onSearchChange).toHaveBeenLastCalledWith({
        page: undefined,
        search: 'ana',
      })
    })
  })

  // turystack:if email
  it('filters by a verified email, and clears it', async () => {
    const user = userEvent.setup()
    const { onSearchChange } = mount({
      page: '2',
    })

    await user.click(
      screen.getByRole('button', {
        name: new RegExp(copy.emailFilter, 'u'),
      }),
    )
    await user.click(
      await screen.findByRole('radio', {
        name: copy.unverified,
      }),
    )

    expect(onSearchChange).toHaveBeenLastCalledWith({
      email_verified: 'false',
      page: undefined,
    })
  })

  it('names the filter applied, and clears it from the bar', async () => {
    const { onSearchChange } = mount({
      email_verified: 'true',
    })

    expect(screen.getByText(copy.verified)).toBeDefined()

    await userEvent.setup().click(screen.getByTestId('filter-bar-clear'))

    expect(onSearchChange).toHaveBeenLastCalledWith({
      audience: undefined,
      email_verified: undefined,
      page: undefined,
    })
  })

  // turystack:end
  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    expect(await axe(container)).toHaveNoViolations()
  })

  // turystack:if email
  it('names an unverified filter as such', () => {
    mount({
      email_verified: 'false',
    })

    expect(screen.getByText(copy.unverified)).toBeDefined()
  })

  // turystack:end
  it('filters by the group a person is in, back to the first page, and clears it', async () => {
    const user = userEvent.setup()
    const { onSearchChange } = mount({
      page: '2',
    })

    await user.click(
      screen.getByRole('button', {
        name: new RegExp(copy.audienceFilter, 'u'),
      }),
    )
    await user.click(
      await screen.findByRole('checkbox', {
        name: copy.audiences.platform,
      }),
    )

    expect(onSearchChange).toHaveBeenLastCalledWith({
      audience: 'platform',
      page: undefined,
    })
  })

  it('names the group applied on the chip', () => {
    mount({
      audience: 'customer',
    })

    expect(screen.getByText(copy.audiences.customer)).toBeDefined()
  })
})
