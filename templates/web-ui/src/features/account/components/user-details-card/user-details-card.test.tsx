import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { renderWithProviders } from '@turystack/react-testing'

import { UserDetailsCard } from '@/features/account/components/user-details-card/user-details-card.js'
import type { UserDetailsCardProps } from '@/features/account/components/user-details-card/user-details-card.types.js'
import type { UserProfile } from '@/register.js'
import { makeUserAvatarUpload } from '@/support/test/fixtures/user-avatar.js'
import { makeUserProfile } from '@/support/test/fixtures/user-profile.js'
import { messages } from '@/support/test/messages.js'
import { SHIPPED_PERMISSION_KEYS } from '@/support/shipped-permissions/shipped-permissions.constants.js'

// turystack:if email_proof
const emailChange = {
  onConfirmEmailChange: vi.fn(),
  onRequestEmailChange: vi.fn(),
}
// turystack:end
// turystack:if phone_proof
const phoneChange = {
  onConfirmPhoneChange: vi.fn(),
  onRequestPhoneChange: vi.fn(),
}
// turystack:end

function mount(
  profile: UserProfile,
  // turystack:if email_proof
  change: UserDetailsCardProps['emailChange'] | null = emailChange,
  // turystack:end
  // turystack:if phone_proof
  numberChange: UserDetailsCardProps['phoneChange'] | null = phoneChange,
  // turystack:end
) {
  return renderWithProviders(
    <UserDetailsCard
      audience="__ROLE_APP__"
      avatarUpload={makeUserAvatarUpload()}
      // turystack:if email_proof
      emailChange={change ?? undefined}
      // turystack:end
      onUpdateProfile={vi.fn()}
      // turystack:if phone_proof
      phoneChange={numberChange ?? undefined}
      // turystack:end
      profile={profile}
    />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )
}

const details = messages.iam.profile.details

function changeOf(field: string) {
  return screen.queryByRole('button', {
    name: details.changeOf.replace('{field}', field),
  })
}

describe('UserDetailsCard', () => {
  it('reads each fact as a row, no field open, a Change only where the person changes it', () => {
    mount(makeUserProfile())

    expect(
      screen.getByRole('button', {
        name: messages.iam.profile.photo.sendLabel,
      }),
    ).toBeDefined()
    expect(screen.getByText('Ana Ribeiro')).toBeDefined()
    // turystack:if email
    expect(screen.getByText('ana@acme.test')).toBeDefined()
    // turystack:end
    // turystack:if phone_required
    expect(screen.getByText('+5511998877665')).toBeDefined()
    // turystack:end
    // turystack:if company
    expect(screen.getByText('Ribeiro Turismo')).toBeDefined()
    // turystack:if localized_content
    expect(screen.getByText('Owner')).toBeDefined()
    // turystack:else
    expect(screen.getByText(messages.iam.shippedRoles.owner.name)).toBeDefined()
    // turystack:end
    // turystack:else
    expect(
      // turystack:if localized_content
      screen.getByText('Operator'),
      // turystack:else
      screen.getByText(messages.iam.shippedRoles.operator.name),
      // turystack:end
    ).toBeDefined()
    // turystack:end
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(changeOf(messages.iam.profile.name.label)?.textContent).toBe(
      details.change,
    )
    // turystack:if email
    expect(changeOf(details.email)?.textContent).toBe(details.change)
    // turystack:end
    // turystack:if phone
    expect(changeOf(details.phone)?.textContent).toBe(details.change)
    // turystack:end
    // turystack:if company
    expect(changeOf(details.organization)).toBeNull()
    // turystack:end
    expect(changeOf(details.role)).toBeNull()
    expect(
      screen.getAllByRole('button', {
        name: new RegExp(details.change, 'u'),
      }),
    // turystack:if email && phone
    ).toHaveLength(3)
    // turystack:else
    ).toHaveLength(2)
    // turystack:end
  })

  // turystack:if email_proof
  it('reads the e-mail with no action where the audience cannot change it', () => {
    mount(makeUserProfile(), null)

    expect(screen.getByText('ana@acme.test')).toBeDefined()
    expect(changeOf(details.email)).toBeNull()
  })

  // turystack:end
  // turystack:if phone_proof
  it('reads the phone with no action where the audience cannot change it', () => {
    mount(
      makeUserProfile({
        phone: '+5511998877665',
      }),
      // turystack:if email_proof
      undefined,
      // turystack:end
      null,
    )

    expect(screen.getByText('+5511998877665')).toBeDefined()
    expect(changeOf(details.phone)).toBeNull()
  })

  // turystack:end
  // turystack:if company
  it('a person acting for no organization: no organization, no role, the rest as ever', () => {
    mount({
      ...makeUserProfile(),
      organization: null,
      role: null,
    })

    // turystack:if email
    expect(screen.getByText('ana@acme.test')).toBeDefined()
    // turystack:end
    // turystack:if phone_required
    expect(screen.getByText('+5511998877665')).toBeDefined()
    // turystack:end
    expect(screen.queryByText(details.organization)).toBeNull()
    expect(screen.queryByText(details.role)).toBeNull()
  })

  // turystack:else
  it('a person holding no role: no role, the rest as ever', () => {
    mount({
      ...makeUserProfile(),
      role: null,
    })

    // turystack:if email
    expect(screen.getByText('ana@acme.test')).toBeDefined()
    // turystack:end
    // turystack:if phone_required
    expect(screen.getByText('+5511998877665')).toBeDefined()
    // turystack:end
    expect(screen.queryByText(details.role)).toBeNull()
  })

  // turystack:end
  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount(makeUserProfile())

    expect(await axe(container)).toHaveNoViolations()
  })
})
