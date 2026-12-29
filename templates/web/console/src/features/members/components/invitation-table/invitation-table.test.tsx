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
import type { PermissionId } from '@turystack/react-ui'

import { makeInvitation, pageOf } from '@/support/test/fixtures/organization'

import { InvitationTable } from './invitation-table'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listInvitations } from '@/~sdk/invitation/list-invitations'
import messages from '@/i18n/__BASE_LOCALE__/index'

const read = vi.fn()

answerWith(listInvitations, read)

const copy = messages.iam.invitations

function mount(permissions: PermissionId[] = []) {
  const onInvite = vi.fn()
  const view = renderWithProviders(
    <InvitationTable
      onInvite={onInvite}
      onSearchChange={vi.fn()}
      search={{}}
    />,
    {
      permissions,
    },
  )

  return {
    ...view,
    onInvite,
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

describe('the outcomes of the invitations read @five-outcomes', () => {
  it('pending: no retry yet', () => {
    read.mockReturnValue(new Promise(() => undefined))

    mount()

    expect(retry()).toBeNull()
  })

  it('empty: says none was sent, with the way to invite', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(pageOf([]))

    const { onInvite } = mount([
      'console:member.invite',
    ])

    expect(await screen.findByText(copy.empty)).toBeDefined()
    await user.click(
      screen.getByRole('button', {
        name: copy.invite,
      }),
    )
    expect(onInvite).toHaveBeenCalledTimes(1)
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

  it('success: each address, what it grants and its state', async () => {
    read.mockResolvedValue(
      pageOf([
        makeInvitation(),
      ]),
    )

    mount()

    expect(await screen.findByText('__INVITED_VALUE__')).toBeDefined()
    expect(screen.getByText(copy.status.pending)).toBeDefined()
  })
})

describe('the invitation table', () => {
  it('keeps the way to invite on screen, inert, without the permission @denial-visible', async () => {
    read.mockResolvedValue(pageOf([]))

    mount()

    await screen.findByText(copy.empty)

    expect(
      screen
        .getByRole('button', {
          name: copy.invite,
        })
        .getAttribute('aria-disabled'),
    ).toBe('true')
  })

  it('has no accessibility violations @axe-clean', async () => {
    read.mockResolvedValue(
      pageOf([
        makeInvitation(),
      ]),
    )

    const { container } = mount()

    await screen.findByText('__INVITED_VALUE__')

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
        makeInvitation(),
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
      <InvitationTable
        onInvite={vi.fn()}
        onSearchChange={onSearchChange}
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

  it('opens an invitation from its row, keeping the address it was read at', async () => {
    const user = userEvent.setup()
    const onSearchChange = vi.fn()

    read.mockResolvedValue(
      pageOf([
        makeInvitation(),
      ]),
    )
    renderWithProviders(
      <InvitationTable
        onInvite={vi.fn()}
        onSearchChange={onSearchChange}
        search={{
          page: '2',
          tab: 'pending',
        }}
      />,
    )

    await user.click(await screen.findByText('__INVITED_VALUE__'))

    await vi.waitFor(() => {
      expect(onSearchChange).toHaveBeenCalledWith({
        invitation: 'ivt_00UTbTTDU02sfpk6uHV95NzM',
        page: '2',
        tab: 'pending',
      })
    })
  })
})
