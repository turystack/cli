import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { PeopleTabs } from './people-tabs'
import messages from '@/i18n/__BASE_LOCALE__/index'
import { renderWithProviders } from '@turystack/react-testing'

function mount(tab: 'roles' | undefined) {
  const onTabChange = vi.fn()
  const view = renderWithProviders(
    <PeopleTabs
      onTabChange={onTabChange}
      roles={<span>the roles</span>}
      tab={tab}
      users={<span>the users</span>}
    />,
  )

  return {
    ...view,
    onTabChange,
  }
}

// The tab list measures itself; jsdom has no ResizeObserver.
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      disconnect() {
        return undefined
      }

      observe() {
        return undefined
      }

      unobserve() {
        return undefined
      }
    },
  )
})

describe('the people tabs', () => {
  it('opens on the users, and hands the roles tab up', async () => {
    const user = userEvent.setup()
    const { onTabChange } = mount(undefined)

    expect(screen.getByText('the users')).toBeDefined()

    await user.click(
      screen.getByRole('tab', {
        name: messages.iam.customers.roles,
      }),
    )

    expect(onTabChange).toHaveBeenCalledWith('roles')
  })

  it('shows the roles on their tab', () => {
    mount('roles')

    expect(screen.getByText('the roles')).toBeDefined()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount(undefined)

    expect(await axe(container)).toHaveNoViolations()
  })
})
