import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '@turystack/react-testing'
import { Page, type PermissionId } from '@turystack/react-ui'

import { makeUser } from '@/support/test/fixtures/platform'

import { UserPageHeader } from './user-page-header'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { getUser } from '@/~sdk/user/get-user'
import messages from '@/i18n/__BASE_LOCALE__/index'

const READ: PermissionId[] = [
  'backoffice:user.read',
]

const read = vi.fn()

answerWith(getUser, read)

const copy = messages.iam.people

function mount(permissions = READ) {
  return renderWithProviders(
    <Page>
      <UserPageHeader kind="customer" userId="usr_00UTbTGAj02vptbQdLyYx7M8" />
    </Page>,
    {
      permissions,
    },
  )
}

describe('UserPageHeader', () => {
  it('holds the place with a neutral title while the person loads', () => {
    read.mockReturnValue(new Promise(() => undefined))

    mount()

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: copy.detail,
      }),
    ).toBeDefined()
  })

  it('titles the page with their name, and links back to the list', async () => {
    read.mockResolvedValue(makeUser())

    mount()

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Ana Ribeiro',
      }),
    ).toBeDefined()
    expect(
      screen
        .getByRole('link', {
          name: messages.iam.customers.title,
        })
        .getAttribute('href'),
    ).toBe('/customers')
  })

  it('shows no way back to a list the person cannot open @permission-opens-page', () => {
    read.mockReturnValue(new Promise(() => undefined))

    mount([])

    expect(screen.queryByRole('link')).toBeNull()
  })
})
