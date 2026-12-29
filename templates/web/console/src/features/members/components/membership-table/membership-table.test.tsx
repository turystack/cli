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

import { makeMember, pageOf } from '@/support/test/fixtures/organization'
import { makeProfile } from '@/support/test/fixtures/profile'

import { MembershipTable } from './membership-table'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listMembers } from '@/~sdk/membership/list-members'
import { getProfile } from '@/~sdk/profile/get-profile'
import type { MembersSearch } from '@/features/members/support/members/members.query'
import messages from '@/i18n/__BASE_LOCALE__/index'

const read = vi.fn()
const readProfile = vi.fn()

answerWith(listMembers, read)

answerWith(getProfile, readProfile)

const copy = messages.iam.members

function mount(search = {}) {
  const onSearchChange = vi.fn()

  readProfile.mockResolvedValue(
    makeProfile({
      user_id: 'usr_00UTbTIRf02yxSB9VmwRDAoq',
    }),
  )

  const view = renderWithProviders(
    <MembershipTable onSearchChange={onSearchChange} search={search} />,
  )

  return {
    ...view,
    onSearchChange,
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

describe('the outcomes of the members read @five-outcomes', () => {
  it('pending: keeps the table, with no retry', () => {
    read.mockReturnValue(new Promise(() => undefined))

    mount()

    expect(retry()).toBeNull()
  })

  it('empty: says the list is empty, never a failure', async () => {
    read.mockResolvedValue(pageOf([]))

    mount()

    expect(await screen.findByRole('table')).toBeDefined()
    expect(screen.queryByText(messages.app.readFailed)).toBeNull()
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

  it('denied: the reason in place of the rows, with no retry @denial-visible', async () => {
    read.mockRejectedValue(apiFailure(403, 'access.forbidden', 'Forbidden'))

    mount()

    expect(
      await screen.findByText(messages.access.errors.forbidden),
    ).toBeDefined()
    expect(retry()).toBeNull()
  })

  it('success: each person with their role, the signed-in one marked', async () => {
    read.mockResolvedValue(
      pageOf([
        makeMember(),
      ]),
    )

    mount()

    expect(await screen.findByText('Caio Lima')).toBeDefined()
    expect(
      // turystack:if localized_content
      screen.getByText('Member'),
      // turystack:else
      screen.getByText(messages.iam.shippedRoles.member.name),
      // turystack:end
    ).toBeDefined()
    // turystack:if workspaces
    expect(screen.getByText(copy.wholeOrganization)).toBeDefined()
    // turystack:end
    expect(await screen.findByText(copy.you)).toBeDefined()
  })
})

describe('the member table', () => {
  it('opens a member at the address, keeping the list as it was', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(
      pageOf([
        makeMember(),
      ]),
    )

    const { onSearchChange } = mount({
      page: '2',
    })

    await user.click(
      await screen.findByRole('button', {
        name: messages.app.actions.optionsOf.replace('{name}', 'Caio Lima'),
      }),
    )
    await user.click(
      await screen.findByRole('menuitem', {
        name: messages.app.actions.viewDetails,
      }),
    )

    await vi.waitFor(() => {
      expect(onSearchChange).toHaveBeenCalledWith({
        member: 'mbr_00UTbSh8c02zGukyWpYAXf5E',
        page: '2',
      })
    })
  })

  it('asks before removing a member from the row options, with what it reaches', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(
      pageOf([
        makeMember(),
      ]),
    )

    renderWithProviders(
      <MembershipTable onSearchChange={vi.fn()} search={{}} />,
      {
        permissions: [
          'console:member.remove',
        ],
      },
    )

    await user.click(
      await screen.findByRole('button', {
        name: messages.app.actions.optionsOf.replace('{name}', 'Caio Lima'),
      }),
    )
    await user.click(
      await screen.findByRole('menuitem', {
        name: copy.removeLabel,
      }),
    )

    expect(await screen.findByRole('alertdialog')).toBeDefined()
  })

  it('asks the API for the list as the address says', async () => {
    read.mockResolvedValue(pageOf([]))

    mount({
      page: '2',
    })

    await vi.waitFor(() => {
      expect(read).toHaveBeenCalledWith({
        page: '2',
      })
    })
  })

  it('has no accessibility violations @axe-clean', async () => {
    read.mockResolvedValue(
      pageOf([
        makeMember(),
      ]),
    )

    const { container } = mount()

    await screen.findByText('Caio Lima')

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
        makeMember(),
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

  it('asks the API for the size picked in rows per page, from the first page', async () => {
    const user = userEvent.setup()
    const onSearchChange = vi.fn()
    const pagination = renderHookWithProviders(() => useComponentMessages())
      .result.current.pagination

    readProfile.mockResolvedValue(makeProfile())
    read.mockImplementation(async (parameters: Record<string, string>) => ({
      ...pageOf([
        makeMember(),
      ]),
      meta: {
        limit: Number(parameters.limit ?? 20),
        mode: 'page',
        page: Number(parameters.page ?? 1),
        total_items: 120,
        total_pages: Math.ceil(120 / Number(parameters.limit ?? 20)),
      },
    }))
    const view = renderWithProviders(
      <MembershipTable
        onSearchChange={onSearchChange}
        search={{
          page: '3',
        }}
      />,
    )

    onSearchChange.mockImplementation((next: MembersSearch) =>
      view.rerender(
        <MembershipTable onSearchChange={onSearchChange} search={next} />,
      ),
    )

    await user.click(
      await screen.findByRole('combobox', {
        name: pagination.rowsPerPage,
      }),
    )
    await user.click(
      await screen.findByRole('option', {
        name: '50',
      }),
    )

    expect(onSearchChange).toHaveBeenCalledTimes(1)
    expect(onSearchChange).toHaveBeenCalledWith({
      limit: '50',
    })
    await vi.waitFor(() => {
      expect(read).toHaveBeenLastCalledWith({
        limit: '50',
      })
    })
  })
})
