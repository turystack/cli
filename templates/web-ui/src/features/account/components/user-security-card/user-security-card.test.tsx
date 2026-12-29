// turystack:file-if sign_in_password
import { screen } from '@testing-library/react'
import { renderWithProviders } from '@turystack/react-testing'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { UserSecurityCard } from '@/features/account/components/user-security-card/user-security-card.js'
import { makeUserProfile } from '@/support/test/fixtures/user-profile.js'
import { messages } from '@/support/test/messages.js'
import { SHIPPED_PERMISSION_KEYS } from '@/support/shipped-permissions/shipped-permissions.constants.js'

function mount() {
  return renderWithProviders(
    <UserSecurityCard
      audience="__ROLE_APP__"
      onChangePassword={vi.fn()}
      // turystack:if email_verification
      onSendVerificationCode={vi.fn()}
      onVerifyContact={vi.fn()}
      // turystack:end
      profile={makeUserProfile()}
    />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )
}

describe('UserSecurityCard', () => {
  // turystack:if email_verification
  it('holds the password and the email as two rows of one list, without naming the section again', () => {
  // turystack:else
  it('holds the password, without naming the section again', () => {
  // turystack:end
    mount()

    expect(screen.getByText(messages.iam.security.password.label)).toBeDefined()
    // turystack:if email_verification
    expect(
      screen.getByText(messages.iam.security.contact.email),
    ).toBeDefined()
    // turystack:end
    expect(screen.queryByText(messages.iam.account.security.label)).toBeNull()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    expect(await axe(container)).toHaveNoViolations()
  })
})
