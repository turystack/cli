import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '@turystack/react-testing'

import { pageOf } from '@/support/test/fixtures/team'

import { MemberListToolbar } from './member-list-toolbar'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listRoles } from '@/~sdk/role/list-roles'
import messages from '@/i18n/__BASE_LOCALE__/index'

answerWith(listRoles, vi.fn().mockResolvedValue(pageOf([])))

describe('the toolbar of the team’s lists', () => {
  it.each([
    [
      'iam.members',
      messages.iam.members,
    ],
    [
      'iam.invitations',
      messages.iam.invitations,
    ],
  ] as const)('names the search box in the words of %s', (words, copy) => {
    renderWithProviders(
      <MemberListToolbar onSearchChange={vi.fn()} search={{}} words={words} />,
    )

    expect(
      screen
        .getByRole('textbox', {
          name: copy.search,
        })
        .getAttribute('placeholder'),
    ).toBe(copy.searchPlaceholder)
  })
})
