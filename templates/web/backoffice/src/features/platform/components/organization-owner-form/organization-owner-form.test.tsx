// turystack:file-if company_invite_only
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import { toast } from '@turystack/react-ui'

import { makeOrganization } from '@/support/test/fixtures/platform'
import { makeInvitation } from '@/support/test/fixtures/team'

import { OrganizationOwnerForm } from './organization-owner-form'
import type { OrganizationOwnerFormProps } from './organization-owner-form.types'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { createOrganization } from '@/~sdk/organization/create-organization'
import { inviteFirstOwner } from '@/~sdk/organization/invite-first-owner'
import messages from '@/i18n/__BASE_LOCALE__/index'

const create = vi.fn()
const invite = vi.fn()

answerWith(createOrganization, create)

answerWith(inviteFirstOwner, invite)

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const copy = messages.iam.organizations
const invitationCopy = messages.iam.invitations

function mount(organization?: OrganizationOwnerFormProps['organization']) {
  const onInvited = vi.fn()
  const view = renderWithProviders(
    <OrganizationOwnerForm
      onCancel={vi.fn()}
      onDirtyChange={vi.fn()}
      onInvited={onInvited}
      organization={organization}
    />,
  )

  return {
    ...view,
    onInvited,
    user: userEvent.setup(),
  }
}

function field(name: string) {
  return screen.getByRole('textbox', {
    name,
  })
}

describe('OrganizationOwnerForm', () => {
  it('creates the organization with its first owner, and hands the invitation up', async () => {
    const invitation = makeInvitation()
    const { onInvited, user } = mount()

    create.mockResolvedValue({
      ...makeOrganization(),
      invitation,
    })

    await user.type(field(copy.name), 'Acme Viagens')
    await user.type(
      field(invitationCopy.__INVITED_CONTACT__),
      '__INVITED_VALUE__{Enter}',
    )

    await vi.waitFor(() => {
      expect(create).toHaveBeenCalledWith({
        body: {
          __INVITED_CONTACT__: '__INVITED_VALUE__',
          name: 'Acme Viagens',
        },
      })
    })
    expect(onInvited).toHaveBeenCalledWith(invitation)
    expect(invite).not.toHaveBeenCalled()
  })

  it('invites the first owner of an organization that exists, asking no name', async () => {
    const organization = makeOrganization()
    const invitation = makeInvitation()
    const { onInvited, user } = mount(organization)

    invite.mockResolvedValue(invitation)

    expect(
      screen.queryByRole('textbox', {
        name: copy.name,
      }),
    ).toBeNull()

    await user.type(
      field(invitationCopy.__INVITED_CONTACT__),
      '__INVITED_VALUE__{Enter}',
    )

    await vi.waitFor(() => {
      expect(invite).toHaveBeenCalledWith({
        body: {
          __INVITED_CONTACT__: '__INVITED_VALUE__',
        },
        organization_id: organization.organization_id,
      })
    })
    expect(onInvited).toHaveBeenCalledWith(invitation)
    expect(create).not.toHaveBeenCalled()
  })

  it('asks for the name, without asking the API', async () => {
    const { user } = mount()

    await user.type(
      field(invitationCopy.__INVITED_CONTACT__),
      '__INVITED_VALUE__{Enter}',
    )

    expect(await screen.findByText(copy.nameRequired)).toBeDefined()
    expect(create).not.toHaveBeenCalled()
  })

  it('refuses something that is no contact, without asking the API', async () => {
    const { user } = mount(makeOrganization())

    await user.type(
      field(invitationCopy.__INVITED_CONTACT__),
      'not-an-address{Enter}',
    )

    expect(
      await screen.findByText(invitationCopy.__INVITED_CONTACT__Invalid),
    ).toBeDefined()
    expect(invite).not.toHaveBeenCalled()
  })

  it.each([
    [
      'iam.invitation_pending',
      messages.iam.errors.invitation_pending,
    ],
    [
      'iam.organization_has_owner',
      messages.iam.errors.organization_has_owner,
    ],
  ])('says the refusal %s in its words', async (code, words) => {
    const { onInvited, user } = mount(makeOrganization())

    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    invite.mockRejectedValue(apiFailure(409, code, 'Conflict'))

    await user.type(
      field(invitationCopy.__INVITED_CONTACT__),
      '__INVITED_VALUE__{Enter}',
    )

    expect(await screen.findByText(words)).toBeDefined()
    expect(onInvited).not.toHaveBeenCalled()
  })

  it('says a failure nobody expected in a toast', async () => {
    const { user } = mount()

    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    create.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )

    await user.type(field(copy.name), 'Acme Viagens')
    await user.type(
      field(invitationCopy.__INVITED_CONTACT__),
      '__INVITED_VALUE__{Enter}',
    )

    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(copy.notCreated, {
        description: messages.app.errors.service_unavailable,
      })
    })
  })

// turystack:if invite_to_email && invite_to_phone
  it('invites by the number alone', async () => {
    const { user } = mount(makeOrganization())

    invite.mockResolvedValue(makeInvitation())

// turystack:if invite_send_choice
    await user.click(
      screen.getByRole('radio', {
        name: invitationCopy.byWhatsApp,
      }),
    )
// turystack:end
    await user.type(field(invitationCopy.phone), '+5511998877660{Enter}')

    await vi.waitFor(() => {
      expect(invite).toHaveBeenCalledWith(
        expect.objectContaining({
          body: {
            email: undefined,
            phone: '+5511998877660',
          },
        }),
      )
    })
  })

  it('asks for a contact, when none was typed', async () => {
    const { user } = mount(makeOrganization())

    await user.click(
      screen.getByRole('button', {
        name: invitationCopy.send,
      }),
    )

    expect(await screen.findByText(invitationCopy.contactRequired)).toBeDefined()
    expect(invite).not.toHaveBeenCalled()
  })

// turystack:end
  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    expect(await axe(container)).toHaveNoViolations()
  })
})
