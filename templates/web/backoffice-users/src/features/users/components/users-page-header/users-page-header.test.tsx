import { screen } from '@testing-library/react'
// turystack:if customer_by_team
import { describe, expect, it, vi } from 'vitest'
// turystack:else
import { describe, expect, it } from 'vitest'
// turystack:end

import { renderWithProviders } from '@turystack/react-testing'
import { Page } from '@turystack/react-ui'

import { UsersPageHeader } from './users-page-header'
import messages from '@/i18n/__BASE_LOCALE__/index'

const copy = messages.iam.people

describe('UsersPageHeader', () => {
  it('titles the list, and says who is in it', () => {
    renderWithProviders(
      <Page>
        {/* turystack:if customer_by_team */}
        <UsersPageHeader onCreate={vi.fn()} />
        {/* turystack:else */}
        <UsersPageHeader />
        {/* turystack:end */}
      </Page>,
    )

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: copy.title,
      }),
    ).toBeDefined()
    expect(screen.getByText(copy.description)).toBeDefined()
// turystack:if customer_by_team
    expect(
      screen.getByRole('button', {
        name: copy.newCustomer.action,
      }),
    ).toBeDefined()
// turystack:end
  })
})
