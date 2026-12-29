import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { RolesToolbar } from './roles-toolbar'
import messages from '@/i18n/__BASE_LOCALE__/index'
import type { PeopleKind } from '@/features/platform/support/platform/platform.types'
import { renderWithProviders } from '@turystack/react-testing'

const copy = messages.iam.roles

function mount(kind: PeopleKind, search = {}) {
  return renderWithProviders(
    <RolesToolbar
      kind={kind}
      onSearchChange={vi.fn()}
      search={search}
    />,
  )
}

describe('the roles toolbar', () => {
  it('filters the customers’ roles by scope, named on the chip', () => {
    mount('customer', {
      kind: 'organization',
    })

    expect(screen.getByText(copy.exclusiveRole)).toBeDefined()
  })

  it('offers the team no scope to filter by', () => {
    mount('platform')

    expect(screen.queryByText(copy.scope)).toBeNull()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount('customer')

    expect(await axe(container)).toHaveNoViolations()
  })
})
