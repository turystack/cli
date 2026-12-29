import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { MembershipStatus } from './membership-status'
import messages from '@/i18n/__BASE_LOCALE__/index'
import { renderWithProviders } from '@turystack/react-testing'

describe('MembershipStatus', () => {
  it.each([
    'active',
    'suspended',
  ] as const)('words the %s status', (status) => {
    renderWithProviders(<MembershipStatus status={status} />)

    expect(
      screen.getByText(messages.iam.people.membershipStatus[status]),
    ).toBeDefined()
  })
})
