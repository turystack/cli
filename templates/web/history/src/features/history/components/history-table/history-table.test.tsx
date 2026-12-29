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

import { answerWith } from '__SCOPE__/web-ui/testing'

import { listAuditEvents } from '@/~sdk/audit-event/list-audit-events'
import messages from '@/i18n/__BASE_LOCALE__/index'
import { historyPageOf, makeAuditEvent } from '@/support/test/fixtures/history'

import { HistoryTable } from './history-table'

const read = vi.fn()

answerWith(listAuditEvents, read)

const copy = messages.audit

function mount(search = {}) {
  const onSearchChange = vi.fn()
  const view = renderWithProviders(
    <HistoryTable
      onSearchChange={onSearchChange}
      search={search}
    />,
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

describe('the outcomes of the history read @five-outcomes', () => {
  it('pending: offers no retry yet', () => {
    read.mockReturnValue(new Promise(() => undefined))

    mount()

    expect(retry()).toBeNull()
  })

  it('empty: says nothing matches, with the way out', async () => {
    read.mockResolvedValue(historyPageOf([]))

    mount()

    expect(await screen.findByText(copy.empty)).toBeDefined()
    expect(screen.getByText(copy.emptyDescription)).toBeDefined()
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

  it('success: each action, what it touched and who did it', async () => {
    read.mockResolvedValue(
      historyPageOf([
        makeAuditEvent(),
      ]),
    )

    mount()

    expect(await screen.findByText(copy.actions.role_updated)).toBeDefined()
    expect(screen.getByText('Atendimento')).toBeDefined()
    expect(screen.getByText('Ana Ribeiro')).toBeDefined()
  })
})

describe('HistoryTable', () => {
  it('asks the API for the list of the address, never for the action opened', async () => {
    read.mockResolvedValue(historyPageOf([]))

    mount({
      action: 'role_updated',
      entry: 'aud_00UWauBjR4QwttuXXK4Z19qT',
    })

    await vi.waitFor(() => {
      expect(read).toHaveBeenCalledWith({
        action: 'role_updated',
      })
    })
  })

  it('opens an action from its row, keeping the list', async () => {
    const user = userEvent.setup()
    const event = makeAuditEvent()

    read.mockResolvedValue(
      historyPageOf([
        event,
      ]),
    )

    const { onSearchChange } = mount({
      page: '2',
    })

    await user.click(await screen.findByText(copy.actions.role_updated))

    expect(onSearchChange).toHaveBeenCalledWith({
      entry: event.audit_event_id,
      page: '2',
    })
  })

  it('opens the same action from its menu', async () => {
    const user = userEvent.setup()
    const event = makeAuditEvent()

    read.mockResolvedValue(
      historyPageOf([
        event,
      ]),
    )

    const { onSearchChange } = mount()

    await user.click(
      await screen.findByRole('button', {
        name: messages.app.actions.optionsOf.replace(
          '{name}',
          copy.actions.role_updated,
        ),
      }),
    )
    await user.click(
      await screen.findByRole('menuitem', {
        name: messages.app.actions.viewDetails,
      }),
    )

    expect(onSearchChange).toHaveBeenCalledWith({
      entry: event.audit_event_id,
    })
  })

  it('hands the next page up, to be written into the address', async () => {
    const user = userEvent.setup()
    const next = renderHookWithProviders(() => useComponentMessages()).result
      .current.pagination.next

    read.mockResolvedValue({
      ...historyPageOf([
        makeAuditEvent(),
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

  it('has no accessibility violations @axe-clean', async () => {
    read.mockResolvedValue(
      historyPageOf([
        makeAuditEvent(),
      ]),
    )

    const { container } = mount()

    await screen.findByText(copy.actions.role_updated)

    expect(await axe(container)).toHaveNoViolations()
  })
})
