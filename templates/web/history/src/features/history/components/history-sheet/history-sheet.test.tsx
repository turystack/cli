import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'

import { answerWith } from '__SCOPE__/web-ui/testing'

import { getAuditEvent } from '@/~sdk/audit-event/get-audit-event'
import messages from '@/i18n/__BASE_LOCALE__/index'
import { makeAuditEvent } from '@/support/test/fixtures/history'

import { HistorySheet } from './history-sheet'

const read = vi.fn()

answerWith(getAuditEvent, read)

const copy = messages.audit
const EVENT = makeAuditEvent()

function mount(entry?: string) {
  const onClose = vi.fn()

  renderWithProviders(
    <HistorySheet
      entry={entry}
      onClose={onClose}
    />,
  )

  return onClose
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('HistorySheet', () => {
  it('stays closed while the address opens no action', () => {
    mount()

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(read).not.toHaveBeenCalled()
  })

  it('shows the action the address opens, and closes', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(EVENT)

    const onClose = mount(EVENT.audit_event_id)
    const dialog = await screen.findByRole('dialog', {
      name: copy.detailTitle,
    })

    expect(
      await within(dialog).findByText(copy.actions.role_updated),
    ).toBeDefined()

    await user.keyboard('{Escape}')

    expect(onClose).toHaveBeenCalled()
  })

  it('says an action that is not there in its words', async () => {
    read.mockRejectedValue(
      apiFailure(404, 'audit.audit_event_not_found', 'Not Found'),
    )

    mount(EVENT.audit_event_id)

    expect(
      await screen.findByText(copy.errors.audit_event_not_found),
    ).toBeDefined()
  })
})
