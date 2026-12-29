import { screen } from '@testing-library/react'
import { renderWithProviders } from '@turystack/react-testing'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { ApplicationPage } from '@/ui/application-page/application-page.js'

function mount() {
  return renderWithProviders(
    <ApplicationPage>
      <h1>the title</h1>
      <span>the body</span>
    </ApplicationPage>,
  )
}

describe('ApplicationPage', () => {
  it('sets every page in the one container, at the full width of its column', () => {
    mount()

    const page = screen.getByText('the body').closest('.page-root')
    const column = screen.getByTestId('layout-content-inner')

    expect(page).not.toBeNull()
    expect(page?.getAttribute('data-width')).toBe('full')
    expect(column.contains(page)).toBe(true)
    expect(column.className).toContain('max-w-')
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    expect(await axe(container)).toHaveNoViolations()
  })
})
