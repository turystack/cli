import { screen } from '@testing-library/react'
import { renderWithProviders } from '@turystack/react-testing'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { ApplicationList } from '@/ui/application-list/application-list.js'

function mount() {
  return renderWithProviders(
    <ApplicationList toolbar={<span>the tools</span>}>
      <span>the rows</span>
    </ApplicationList>,
  )
}

describe('ApplicationList', () => {
  it('sets the tools above the list, one page rhythm apart', () => {
    mount()

    const tools = screen.getByText('the tools')
    const rows = screen.getByText('the rows')
    const body = tools.closest('.page-toolbar')?.parentElement

    expect(body).not.toBeNull()
    expect(body?.className).toContain('gap-6')
    expect(body?.contains(rows.closest('.page-content'))).toBe(true)
    expect(
      tools.compareDocumentPosition(rows) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    expect(await axe(container)).toHaveNoViolations()
  })
})
