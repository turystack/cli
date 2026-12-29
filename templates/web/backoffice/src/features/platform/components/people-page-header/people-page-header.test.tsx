import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { Page } from '@turystack/react-ui'

import { PeoplePageHeader } from './people-page-header'
import messages from '@/i18n/__BASE_LOCALE__/index'
import { renderWithProviders } from '@turystack/react-testing'

describe('PeoplePageHeader', () => {
  it('titles the customers’ page', () => {
    renderWithProviders(
      <Page>
        <PeoplePageHeader
          onCreateRole={vi.fn()}
          tab={undefined}
        />
      </Page>,
    )

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: messages.iam.customers.title,
      }),
    ).toBeDefined()
  })

  it('offers a new role on the roles tab alone', async () => {
    const user = userEvent.setup()
    const onCreateRole = vi.fn()

    renderWithProviders(
      <Page>
        <PeoplePageHeader
          onCreateRole={onCreateRole}
          tab="roles"
        />
      </Page>,
      {
        permissions: [
          'backoffice:role.create',
        ],
      },
    )

    await user.click(
      await screen.findByRole('button', {
        name: messages.iam.roles.new,
      }),
    )

    expect(onCreateRole).toHaveBeenCalled()
  })
})
