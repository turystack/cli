import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { useComponentMessages } from '@turystack/react-i18n'
import {
  renderHookWithProviders,
  renderWithProviders,
} from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import { answerWith } from '__SCOPE__/web-ui/testing'

import { getOrganization } from '@/~sdk/organization/get-organization'
import messages from '@/i18n/__BASE_LOCALE__/index'
import { makeOrganization } from '@/support/test/fixtures/platform'

import { HistoryToolbar } from './history-toolbar'

const READ: PermissionId[] = [
  'backoffice:organization.read',
]

const copy = messages.audit

answerWith(getOrganization, () => Promise.resolve(makeOrganization()))

function mount(search = {}) {
  const onSearchChange = vi.fn()
  const view = renderWithProviders(
    <HistoryToolbar
      onSearchChange={onSearchChange}
      search={search}
    />,
    {
      permissions: READ,
    },
  )

  return {
    ...view,
    onSearchChange,
  }
}

describe('HistoryToolbar', () => {
  it('shows an example of what to type, never the label again', () => {
    mount()

    expect(
      screen
        .getByRole('textbox', {
          name: copy.search,
        })
        .getAttribute('placeholder'),
    ).toBe(copy.searchPlaceholder)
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

  it('writes a period into the address, from the first page', async () => {
    const user = userEvent.setup()
    const { onSearchChange } = mount({
      page: '3',
    })

    await user.click(
      screen.getByRole('button', {
        name: new RegExp(copy.period, 'u'),
      }),
    )
    await user.click(
      await screen.findByRole('radio', {
        name: copy.periods.day,
      }),
    )

    expect(onSearchChange).toHaveBeenCalledWith({
      occurred_at: '>=now-1d',
      page: undefined,
    })
  })

  it('clears every filter but the term', async () => {
    const user = userEvent.setup()
    const labels = renderHookWithProviders(() => useComponentMessages()).result
      .current
    const { onSearchChange } = mount({
      action: 'role_updated',
      occurred_at: '>=now-7d',
      organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
      search: 'ribeiro',
    })

    await user.click(
      screen.getByRole('button', {
        name: labels.filterBar.clear,
      }),
    )

    expect(onSearchChange).toHaveBeenLastCalledWith({
      action: undefined,
      occurred_at: undefined,
      organization_id: undefined,
      page: undefined,
      search: 'ribeiro',
    })
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    expect(await axe(container)).toHaveNoViolations()
  })
})
