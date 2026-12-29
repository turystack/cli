import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { OrganizationsToolbar } from './organizations-toolbar'
import messages from '@/i18n/__BASE_LOCALE__/index'
import {
  renderHookWithProviders,
  renderWithProviders,
} from '@turystack/react-testing'
import { useComponentMessages } from '@turystack/react-i18n'

const copy = messages.iam.organizations

function mount(search = {}) {
  const onSearchChange = vi.fn()
  const view = renderWithProviders(
    <OrganizationsToolbar
      onSearchChange={onSearchChange}
      search={search}
    />,
  )

  return {
    ...view,
    onSearchChange,
  }
}

describe('the organizations toolbar', () => {
  it('shows an example of what to type, never the label again (item 12)', () => {
    mount()

    const term = screen.getByRole('textbox', {
      name: copy.search,
    })

    expect(term.getAttribute('placeholder')).toBe(copy.searchPlaceholder)
    expect(copy.searchPlaceholder).not.toBe(copy.search)
  })

  it('writes a kind filter into the address with the codec, from the first page', async () => {
    const user = userEvent.setup()
    const { onSearchChange } = mount({
      page: '3',
    })

    await user.click(
      screen.getByRole('button', {
        name: new RegExp(copy.kindLabel, 'u'),
      }),
    )
    await user.click(
      await screen.findByRole('checkbox', {
        name: copy.kinds.platform,
      }),
    )

    expect(onSearchChange).toHaveBeenCalledWith({
      kind: 'platform',
      page: undefined,
    })
  })

  it('explains the kind beside its label, since it is a concept of the product', async () => {
    const user = userEvent.setup()

    mount()

    await user.click(
      screen.getByRole('button', {
        name: new RegExp(copy.kindLabel, 'u'),
      }),
    )

    const group = await screen.findByRole('group', {
      name: copy.kindLabel,
    })
    const described = (group.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ')

    expect(described).toContain(copy.kindTooltip)
  })

  it('drops the term back to the first page', async () => {
    const user = userEvent.setup()
    const { onSearchChange } = mount({
      page: '2',
    })

    await user.type(
      screen.getByRole('textbox', {
        name: copy.search,
      }),
      'ribeiro',
    )

    await vi.waitFor(() => {
      expect(onSearchChange).toHaveBeenLastCalledWith({
        page: undefined,
        search: 'ribeiro',
      })
    })
  })

  it('writes a status filter into the address, from the first page', async () => {
    const user = userEvent.setup()
    const { onSearchChange } = mount({
      page: '3',
    })

    await user.click(
      screen.getByRole('button', {
        name: new RegExp(copy.status, 'u'),
      }),
    )
    await user.click(
      await screen.findByRole('checkbox', {
        name: copy.statuses.suspended,
      }),
    )

    expect(onSearchChange).toHaveBeenCalledWith({
      page: undefined,
      status: 'suspended',
    })
  })

  it('removes one filter, or clears them all but the term and the order', async () => {
    const user = userEvent.setup()
    const labels = renderHookWithProviders(() => useComponentMessages()).result
      .current
    const { onSearchChange } = mount({
      kind: 'platform',
      search: 'ribeiro',
      sort: 'name',
      status: 'active',
    })

    await user.click(
      screen.getByRole('button', {
        name: labels.filterChip.remove(copy.kindLabel),
      }),
    )

    expect(onSearchChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        kind: undefined,
        status: 'active',
      }),
    )

    await user.click(
      screen.getByRole('button', {
        name: labels.filterChip.remove(copy.status),
      }),
    )

    expect(onSearchChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        kind: 'platform',
        status: undefined,
      }),
    )

    await user.click(
      screen.getByRole('button', {
        name: labels.filterBar.clear,
      }),
    )

    expect(onSearchChange).toHaveBeenLastCalledWith({
      kind: undefined,
      page: undefined,
      search: 'ribeiro',
      sort: 'name',
      status: undefined,
    })
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    expect(await axe(container)).toHaveNoViolations()
  })
})
