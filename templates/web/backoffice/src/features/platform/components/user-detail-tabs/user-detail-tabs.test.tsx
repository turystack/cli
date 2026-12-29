import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '@turystack/react-testing'

import { makeUserMembership, pageOf } from '@/support/test/fixtures/platform'

import { UserDetailTabs } from './user-detail-tabs'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listUserMemberships } from '@/~sdk/user/list-user-memberships'
import messages from '@/i18n/__BASE_LOCALE__/index'

const memberships = vi.fn()

answerWith(listUserMemberships, memberships)

const copy = messages.iam.people

function mount(tab?: 'organizations') {
  const onTabChange = vi.fn()

  renderWithProviders(
    <UserDetailTabs
      memberships={<span>the organizations</span>}
      onTabChange={onTabChange}
      overview={<span>the overview</span>}
      tab={tab}
      userId="usr_00UTbTGAj02vptbQdLyYx7M8"
    />,
  )

  return onTabChange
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

describe('UserDetailTabs', () => {
  it('opens on the overview, counting the organizations the person belongs to', async () => {
    memberships.mockResolvedValue(
      pageOf([
        makeUserMembership(),
      ]),
    )

    mount()

    expect(screen.getByText('the overview')).toBeDefined()
    expect(
      await screen.findByRole('tab', {
        name: new RegExp(`${copy.memberships}.*1`, 'u'),
      }),
    ).toBeDefined()
  })

  it('shows the organizations on their tab, and hands a switch up', async () => {
    memberships.mockReturnValue(new Promise(() => undefined))

    const onTabChange = mount('organizations')

    expect(screen.getByText('the organizations')).toBeDefined()

    await userEvent.setup().click(
      screen.getByRole('tab', {
        name: copy.overview,
      }),
    )

    expect(onTabChange).toHaveBeenCalledWith(undefined)
  })

  it('switches to the organizations tab', async () => {
    memberships.mockReturnValue(new Promise(() => undefined))

    const onTabChange = mount()

    await userEvent.setup().click(
      screen.getByRole('tab', {
        name: copy.memberships,
      }),
    )

    expect(onTabChange).toHaveBeenCalledWith('organizations')
  })
})
