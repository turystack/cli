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

import {
  makeListedUser,
  pageOf,
} from '@/support/test/fixtures/users'
import {
  CUSTOMER_ROLE,
  OPERATOR_ROLE,
} from '@/support/test/fixtures/users.constants'

import { UserTable } from './user-table'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listUsers } from '@/~sdk/user/list-users'
import messages from '@/i18n/__BASE_LOCALE__/index'

const read = vi.fn()

// The hook reaches the client through its own module.
answerWith(listUsers, read)

const copy = messages.iam.people

function mount(search = {}) {
  const onView = vi.fn()
  const onSearchChange = vi.fn()
  const view = renderWithProviders(
    <UserTable
      onSearchChange={onSearchChange}
      onView={onView}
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

describe('the outcomes of the people read @five-outcomes', () => {
  it('pending: offers no retry yet', () => {
    read.mockReturnValue(new Promise(() => undefined))

    mount()

    expect(retry()).toBeNull()
  })

  it('empty: says nobody matches', async () => {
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

  it('success: each person, how they are reached, and a missing sign-in said plainly', async () => {
    read.mockResolvedValue(
      pageOf([
        makeListedUser({
          last_signed_in_at: null,
        }),
      ]),
    )

    mount()

    expect(await screen.findByText('Ana Ribeiro')).toBeDefined()
    // turystack:if email
    expect(screen.getByText(copy.verified)).toBeDefined()
    // turystack:end
    expect(screen.getByText(copy.never)).toBeDefined()
  })
})

// turystack:if email
describe('the people table, an e-mail still to verify', () => {
  it('marks the e-mail of a person who has not verified it', async () => {
    read.mockResolvedValue(
      pageOf([
        makeListedUser({
          email_verified: false,
        }),
      ]),
    )

    mount()

    expect(await screen.findByText(copy.unverified)).toBeDefined()
  })
})

// turystack:end
describe('the people table', () => {
  it('asks the API for the term in the address', async () => {
    read.mockResolvedValue(pageOf([]))

    mount({
      search: 'ana',
    })

    await vi.waitFor(() => {
      expect(read).toHaveBeenCalledWith({
        search: 'ana',
      })
    })
  })

  it('names the roles a person holds, in the reader’s language', async () => {
    read.mockResolvedValue(
      pageOf([
        makeListedUser({
          roles: [
            CUSTOMER_ROLE,
            OPERATOR_ROLE,
          ],
        }),
      ]),
    )

    mount()

    // turystack:if localized_content
    expect(
      await screen.findByText(`${CUSTOMER_ROLE.name}, ${OPERATOR_ROLE.name}`),
    ).toBeDefined()
    // turystack:else
    const { customer, operator } = messages.iam.shippedRoles

    expect(
      await screen.findByText(`${customer.name}, ${operator.name}`),
    ).toBeDefined()
    // turystack:end
  })

  it('sorts by the header clicked, written into the address on the first page', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(
      pageOf([
        makeListedUser(),
      ]),
    )

    const { onSearchChange } = mount({
      page: '2',
    })

    await screen.findByText('Ana Ribeiro')
    await user.click(
      screen.getByRole('button', {
        name: copy.person,
      }),
    )

    expect(onSearchChange).toHaveBeenCalledWith({
      page: undefined,
      sort: 'name',
    })
  })

  it('opens a person from their row', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(
      pageOf([
        makeListedUser(),
      ]),
    )

    const { onView } = mount()

    await user.click(await screen.findByText('Ana Ribeiro'))

    expect(onView).toHaveBeenCalled()
  })

  it('has no accessibility violations @axe-clean', async () => {
    read.mockResolvedValue(
      pageOf([
        makeListedUser(),
      ]),
    )

    const { container } = mount()

    await screen.findByText('Ana Ribeiro')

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
        makeListedUser(),
      ]),
      meta: {
        limit: 10,
        mode: 'page',
        page: 1,
        total_items: 20,
        total_pages: 2,
      },
    })
    const onSearchChange = vi.fn()

    renderWithProviders(
      <UserTable
        onSearchChange={onSearchChange}
        onView={vi.fn()}
        search={{}}
      />,
    )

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
