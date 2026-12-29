import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithProviders } from '@turystack/react-testing'

import { messages } from '@/support/test/messages.js'

import { InvitationStatus } from '@/features/invitation/components/invitation-status/invitation-status.js'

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
