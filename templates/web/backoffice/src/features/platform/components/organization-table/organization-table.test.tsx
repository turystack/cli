import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { useComponentMessages } from '@turystack/react-i18n'
import {
  apiFailure,
  renderHookWithProviders,
  renderWithProviders,
} from '@turystack/react-testing'

import { makeOrganization, pageOf } from '@/support/test/fixtures/platform'

import { OrganizationTable } from './organization-table'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listOrganizations } from '@/~sdk/organization/list-organizations'
import messages from '@/i18n/__BASE_LOCALE__/index'

const read = vi.fn()

// The hook reaches the client through its own module.
answerWith(listOrganizations, read)

const copy = messages.iam.organizations

function mount(search = {}) {
  const onView = vi.fn()
  const onSearchChange = vi.fn()
  const view = renderWithProviders(
    <OrganizationTable
      onView={onView}
      onSearchChange={onSearchChange}
      search={search}
    />,
  )

  return {
    ...view,
    onSearchChange,
    onView,
  }
}

function retry() {
  return screen.queryByRole('button', {
    name: messages.app.actions.tryAgain,
  })
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('the outcomes of the organizations read @five-outcomes', () => {
  it('pending: offers no retry yet', () => {
    read.mockReturnValue(new Promise(() => undefined))

    mount()

    expect(retry()).toBeNull()
  })

  it('empty: says nothing matches, with the way out', async () => {
    read.mockResolvedValue(pageOf([]))

    mount()

    expect(await screen.findByText(copy.empty)).toBeDefined()
  })

  it('error: the refusal in its words, with a retry', async () => {
    read.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Service Unavailable'),
    )

    mount()

    expect(
      await screen.findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
    expect(retry()).not.toBeNull()
  })

  it('denied: the reason, with no retry @denial-visible', async () => {
    read.mockRejectedValue(apiFailure(403, 'access.forbidden', 'Forbidden'))

    mount()

    expect(
      await screen.findByText(messages.access.errors.forbidden),
    ).toBeDefined()
    expect(retry()).toBeNull()
  })

  it('success: each organization, its kind and status', async () => {
    read.mockResolvedValue(
      pageOf([
        makeOrganization(),
      ]),
    )

    mount()

    expect(await screen.findByText('Ribeiro Turismo')).toBeDefined()
    expect(screen.getByText(copy.kinds.customer)).toBeDefined()
    expect(screen.getByText(copy.statuses.active)).toBeDefined()
  })
})

describe('the organizations table', () => {
  it('asks the API for the search in the address', async () => {
    read.mockResolvedValue(pageOf([]))

    mount({
      kind: 'platform',
    })

    await vi.waitFor(() => {
      expect(read).toHaveBeenCalledWith({
        kind: 'platform',
      })
    })
  })

  it('opens an organization from its row', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(
      pageOf([
        makeOrganization(),
      ]),
    )

    const { onView } = mount()

    await user.click(await screen.findByText('Ribeiro Turismo'))

    expect(onView).toHaveBeenCalled()
  })

  it('has no accessibility violations @axe-clean', async () => {
    read.mockResolvedValue(
      pageOf([
        makeOrganization(),
      ]),
    )

    const { container } = mount()

    await screen.findByText('Ribeiro Turismo')

    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('moving through the pages', () => {
  it('hands the next page up, to be written into the address', async () => {
    const user = userEvent.setup()
    const next = renderHookWithProviders(() => useComponentMessages()).result
      .current.pagination.next

    read.mockResolvedValue({
      ...pageOf([
        makeOrganization(),
      ]),
      meta: {
        limit: 10,
        mode: 'page',
        page: 1,
        total_items: 20,
        total_pages: 2,
      },
    })
    const { onSearchChange } = mount()

    await user.click(
      await screen.findByRole('button', {
        name: next,
      }),
    )

    expect(onSearchChange).toHaveBeenCalledWith(
      expect.objectContaining({
        page: '2',
      }),
    )
  })
})
