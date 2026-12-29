import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { InvitationStatus } from './invitation-status'
import messages from '@/i18n/__BASE_LOCALE__/index'
import { renderWithProviders } from '@turystack/react-testing'

describe('InvitationStatus', () => {
  it.each([
    'pending',
    'accepted',
    'revoked',
    'expired',
  ] as const)('words the %s status', (status) => {
    renderWithProviders(<InvitationStatus status={status} />)

    expect(
      screen.getByText(messages.iam.invitations.status[status]),
    ).toBeDefined()
  })
})
