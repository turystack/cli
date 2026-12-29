import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import { type PermissionId, toast } from '@turystack/react-ui'

import {
  makeInvitation,
  makeRole,
  // turystack:if invite_workspace_choice
  makeWorkspace,
  // turystack:end
  pageOf,
} from '@/support/test/fixtures/organization'

// turystack:if invite_workspace_choice
import { InvitationForm, invitationOf } from './invitation-form'
// turystack:else
import { InvitationForm } from './invitation-form'
// turystack:end
import { answerWith } from '__SCOPE__/web-ui/testing'
import { inviteMember } from '@/~sdk/invitation/invite-member'
import { listRoles } from '@/~sdk/role/list-roles'
// turystack:if invite_workspace_choice
import { listWorkspaces } from '@/~sdk/workspace/list-workspaces'
// turystack:end
// turystack:if invite_workspace_choice
import { WHOLE_ORGANIZATION } from '@/features/members/support/members/members.constants'
// turystack:end
import messages from '@/i18n/__BASE_LOCALE__/index'

const READ: PermissionId[] = [
  'console:role.read',
  // turystack:if invite_workspace_choice
  'console:workspace.read',
  // turystack:end
]

const send = vi.fn()

answerWith(inviteMember, send)

const reads = vi.hoisted(() => ({
  roles: vi.fn(),
  // turystack:if invite_workspace_choice
  workspaces: vi.fn(),
  // turystack:end
}))

answerWith(listRoles, reads.roles)

// turystack:if invite_workspace_choice
answerWith(listWorkspaces, reads.workspaces)

// turystack:end
beforeEach(() => {
  reads.roles.mockResolvedValue(
    pageOf([
      makeRole(),
    ]),
  )
  // turystack:if invite_workspace_choice
  reads.workspaces.mockResolvedValue(
    pageOf([
      makeWorkspace(),
    ]),
  )
  // turystack:end
})

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const copy = messages.iam.invitations

async function fill(email: string) {
  const user = userEvent.setup()

  await user.click(
    screen.getByRole('combobox', {
      name: copy.role,
    }),
  )
  await user.click(
    await screen.findByRole('option', {
      name: 'Support',
    }),
  )
  await user.type(
    screen.getByRole('textbox', {
      name: copy.__INVITED_CONTACT__,
    }),
    `${email}{Enter}`,
  )
}

// turystack:if invite_workspace_choice
describe('invitationOf', () => {
  it('sends no workspace for the whole organization', () => {
    expect(
      invitationOf({
        __INVITED_CONTACT__: '__INVITED_VALUE__',
// turystack:if invite_to_email && invite_to_phone
        phone: '',
// turystack:end
        role_id: 'r',
        workspace_id: WHOLE_ORGANIZATION,
      }),
    ).toEqual({
      __INVITED_CONTACT__: '__INVITED_VALUE__',
      role_id: 'r',
      workspace_id: null,
    })
  })
})

describe('invitationOf, for one workspace', () => {
  it('sends the workspace chosen, and none when none was', () => {
    expect(
      invitationOf({
        __INVITED_CONTACT__: '__INVITED_VALUE__',
// turystack:if invite_to_email && invite_to_phone
        phone: '',
// turystack:end
        role_id: 'r',
        workspace_id: 'w',
      }).workspace_id,
    ).toBe('w')
    expect(
      invitationOf({
        __INVITED_CONTACT__: '__INVITED_VALUE__',
// turystack:if invite_to_email && invite_to_phone
        phone: '',
// turystack:end
        role_id: 'r',
        workspace_id: undefined,
      }).workspace_id,
    ).toBeNull()
  })
})

// turystack:end
describe('InvitationForm', () => {
  it('says a failure nobody expected in a toast, and reports it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    send.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )

    renderWithProviders(<InvitationForm />, {
      permissions: READ,
    })
    await fill('__INVITED_VALUE__')

    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(copy.notInvited, {
        description: messages.app.errors.service_unavailable,
      })
    })
  })

  // turystack:if invite_workspace_choice
  it('says a role or workspace list that could not be read, in its words', async () => {
  // turystack:else
  it('says a role list that could not be read, in its words', async () => {
  // turystack:end
    const user = userEvent.setup()

    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    reads.roles.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )
    // turystack:if invite_workspace_choice
    reads.workspaces.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )
    // turystack:end

    renderWithProviders(<InvitationForm />, {
      permissions: READ,
    })

    await user.click(
      screen.getByRole('combobox', {
        name: copy.role,
      }),
    )

    expect(
      (await screen.findAllByText(messages.app.errors.service_unavailable))
        .length,
    ).toBeGreaterThan(0)
  })

  it('says a refusal about the invitation itself above the form', async () => {
    send.mockRejectedValue(apiFailure(403, 'access.forbidden', 'Forbidden'))

    renderWithProviders(<InvitationForm />, {
      permissions: READ,
    })
    await fill('__INVITED_VALUE__')

    expect(
      await screen.findByText(messages.access.errors.forbidden),
    ).toBeDefined()
  })

  it('invites the address with the role chosen, and hands the invitation up', async () => {
    const onInvited = vi.fn()

    send.mockResolvedValue(makeInvitation())

    renderWithProviders(<InvitationForm onInvited={onInvited} />, {
      permissions: READ,
    })
    await fill('__INVITED_VALUE__')

    await vi.waitFor(() => {
      expect(send).toHaveBeenCalledWith({
        body: {
          __INVITED_CONTACT__: '__INVITED_VALUE__',
          role_id: 'rol_00UTbRs5p02uEFy1uVYxgJBg',
          // turystack:if invite_workspace_choice
          workspace_id: null,
          // turystack:end
        },
      })
    })
    expect(onInvited).toHaveBeenCalled()
  })

  it('puts an address already in the organization next to the address', async () => {
    send.mockRejectedValue(
      apiFailure(409, 'iam.already_member', 'Already a member'),
    )

    renderWithProviders(<InvitationForm />, {
      permissions: READ,
    })
    await fill('__INVITED_VALUE__')

    await vi.waitFor(() => {
      expect(send).toHaveBeenCalled()
    })
    expect(
      await screen.findByText(messages.iam.errors.already_member),
    ).toBeDefined()
  })

// turystack:if invite_to_email && invite_to_phone
  it('invites by the number alone', async () => {
    const user = userEvent.setup()

    send.mockResolvedValue(makeInvitation())

    renderWithProviders(<InvitationForm />, {
      permissions: READ,
    })
    await user.click(
      screen.getByRole('combobox', {
        name: copy.role,
      }),
    )
    await user.click(
      await screen.findByRole('option', {
        name: 'Support',
      }),
    )
// turystack:if invite_send_choice
    await user.click(
      screen.getByRole('radio', {
        name: copy.byWhatsApp,
      }),
    )
// turystack:end
    await user.type(
      screen.getByRole('textbox', {
        name: copy.phone,
      }),
      '+5511998877660{Enter}',
    )

    await vi.waitFor(() => {
      expect(send).toHaveBeenCalledWith({
        body: expect.objectContaining({
          email: undefined,
          phone: '+5511998877660',
        }),
      })
    })
  })

  it('asks for a contact, when none was typed', async () => {
    const user = userEvent.setup()

    renderWithProviders(<InvitationForm />, {
      permissions: READ,
    })
    await user.click(
      screen.getByRole('combobox', {
        name: copy.role,
      }),
    )
    await user.click(
      await screen.findByRole('option', {
        name: 'Support',
      }),
    )
    await user.click(
      screen.getByRole('button', {
        name: copy.send,
      }),
    )

    expect(await screen.findByText(copy.contactRequired)).toBeDefined()
    expect(send).not.toHaveBeenCalled()
  })

// turystack:end
  it('refuses something that is no address, without asking the API', async () => {
    renderWithProviders(<InvitationForm />, {
      permissions: READ,
    })
    await fill('not-an-address')

    expect(await screen.findByText(copy.__INVITED_CONTACT__Invalid)).toBeDefined()
    expect(send).not.toHaveBeenCalled()
  })

  it('shows what to type in the address, and how long the link lasts', () => {
    renderWithProviders(<InvitationForm />, {
      permissions: READ,
    })

    expect(
      screen
        .getByRole('textbox', {
          name: copy.__INVITED_CONTACT__,
        })
        .getAttribute('placeholder'),
    ).toBe(copy.__INVITED_CONTACT__Placeholder)
    expect(screen.getByText(copy.contactHint)).toBeDefined()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = renderWithProviders(<InvitationForm />, {
      permissions: READ,
    })

    expect(await axe(container)).toHaveNoViolations()
  })
})
