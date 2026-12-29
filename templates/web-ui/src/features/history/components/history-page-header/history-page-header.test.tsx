// turystack:file-if audit
import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithProviders } from '@turystack/react-testing'
import { Page } from '@turystack/react-ui'

import { messages } from '@/support/test/messages.js'

import { HistoryPageHeader } from '@/features/history/components/history-page-header/history-page-header.js'

describe('HistoryPageHeader', () => {
  it('titles the page and says what it holds', () => {
    renderWithProviders(
      <Page>
        <HistoryPageHeader />
      </Page>,
    )

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: messages.audit.title,
      }),
    ).toBeDefined()
    expect(screen.getByText(messages.audit.description)).toBeDefined()
  })
})
