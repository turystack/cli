import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { Page } from '@turystack/react-ui'

import { MembersPageHeader } from './members-page-header'
import messages from '@/i18n/__BASE_LOCALE__/index'
import { renderWithProviders } from '@turystack/react-testing'

describe('the members page header', () => {
  it('names the page, says what it is for, and invites from the header', () => {
    renderWithProviders(
      <Page>
        <MembersPageHeader onInvite={vi.fn()} />
      </Page>,
    )

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: messages.iam.members.title,
      }),
    ).toBeDefined()
    expect(screen.getByText(messages.iam.members.description)).toBeDefined()
    expect(
      screen.getByRole('button', {
        name: messages.iam.invitations.invite,
      }),
    ).toBeDefined()
  })
})
