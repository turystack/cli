import { screen } from '@testing-library/react'
import { renderWithProviders } from '@turystack/react-testing'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { ApplicationLoading } from '@/ui/application-loading/application-loading.js'

describe('ApplicationLoading', () => {
  it('holds the place of what is on its way', () => {
    renderWithProviders(<ApplicationLoading />)

    expect(screen.getByTestId('loaded-pending')).toBeDefined()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = renderWithProviders(<ApplicationLoading />)

    expect(await axe(container)).toHaveNoViolations()
  })
})
