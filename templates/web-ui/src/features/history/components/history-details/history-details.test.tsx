// turystack:file-if audit
import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { renderWithProviders } from '@turystack/react-testing'

import { makeAuditEvent } from '@/support/test/fixtures/history.js'
import { messages } from '@/support/test/messages.js'

import { HistoryDetails } from '@/features/history/components/history-details/history-details.js'

const copy = messages.audit

describe('HistoryDetails', () => {
  it('says what was done, by whom, from where, and what changed', () => {
    renderWithProviders(<HistoryDetails event={makeAuditEvent()} />)

    expect(screen.getByText(copy.actions.role_updated)).toBeDefined()
    expect(screen.getByText('Ana Ribeiro')).toBeDefined()
    expect(screen.getByText('189.40.12.77')).toBeDefined()
    expect(screen.getByText(copy.changes.title)).toBeDefined()
    expect(screen.getByText('Suporte → Atendimento')).toBeDefined()
  })

  it('leaves the changes out when nothing declared changed', () => {
    renderWithProviders(
      <HistoryDetails
        event={makeAuditEvent({
          action: 'role_deleted',
          changes: {},
        })}
      />,
    )

    expect(screen.queryByText(copy.changes.title)).toBeNull()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = renderWithProviders(
      <HistoryDetails event={makeAuditEvent()} />,
    )

    expect(await axe(container)).toHaveNoViolations()
  })
})
