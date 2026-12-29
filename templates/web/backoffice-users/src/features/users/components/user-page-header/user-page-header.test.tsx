import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '@turystack/react-testing'
import { Page } from '@turystack/react-ui'

import { makeUser } from '@/support/test/fixtures/users'

import { UserPageHeader } from './user-page-header'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { getUser } from '@/~sdk/user/get-user'
import messages from '@/i18n/__BASE_LOCALE__/index'

const read = vi.fn()

answerWith(getUser, read)

const copy = messages.iam.people

function mount() {
  return renderWithProviders(
    <Page>
      <UserPageHeader userId="usr_00UTbTGAj02vptbQdLyYx7M8" />
    </Page>,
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
          name: copy.title,
        })
        .getAttribute('href'),
    ).toBe('/users')
  })
})
