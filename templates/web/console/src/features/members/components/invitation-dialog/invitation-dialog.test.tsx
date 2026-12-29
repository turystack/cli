import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { useComponentMessages } from '@turystack/react-i18n'
import {
  renderHookWithProviders,
  renderWithProviders,
} from '@turystack/react-testing'
// turystack:if invite_email || invite_whatsapp
import { type PermissionId, toast } from '@turystack/react-ui'
// turystack:else
import type { PermissionId } from '@turystack/react-ui'
// turystack:end

import {
  makeInvitation,
  makeRole,
  // turystack:if invite_workspace_choice
  makeWorkspace,
  // turystack:end
  pageOf,
} from '@/support/test/fixtures/organization'

import { InvitationDialog } from './invitation-dialog'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { inviteMember } from '@/~sdk/invitation/invite-member'
import { listRoles } from '@/~sdk/role/list-roles'
// turystack:if invite_workspace_choice
import { listWorkspaces } from '@/~sdk/workspace/list-workspaces'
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

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

answerWith(listRoles, () =>
  Promise.resolve(
    pageOf([
      makeRole(),
    ]),
  ),
)

// turystack:if invite_workspace_choice
answerWith(listWorkspaces, () =>
  Promise.resolve(
    pageOf([
      makeWorkspace(),
    ]),
  ),
)

// turystack:end
const copy = messages.iam.invitations

function mount() {
  const onClose = vi.fn()

  renderWithProviders(<InvitationDialog onClose={onClose} open />, {
    permissions: READ,
  })

  return onClose
}

describe('the invite dialog', () => {
  it('opens the invitation form', async () => {
    mount()

    expect(
      await screen.findByRole('dialog', {
        name: copy.inviteTitle,
      }),
    ).toBeDefined()
  })

  it('closes at once with nothing typed', async () => {
    const unsaved = renderHookWithProviders(() => useComponentMessages()).result
      .current.unsaved
    const onClose = mount()

    await userEvent.setup().click(
      await screen.findByRole('button', {
        name: copy.cancel,
      }),
    )

    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1)
    })
    expect(screen.queryByText(unsaved.title)).toBeNull()
  })

  it('asks before closing with an address typed', async () => {
    const unsaved = renderHookWithProviders(() => useComponentMessages()).result
      .current.unsaved
    const user = userEvent.setup()
    const onClose = mount()

    await user.type(
      await screen.findByRole('textbox', {
        name: copy.__INVITED_CONTACT__,
      }),
      '__INVITED_VALUE__',
    )
    await user.click(
      screen.getByRole('button', {
        name: copy.cancel,
      }),
    )

    expect(await screen.findByText(unsaved.title)).toBeDefined()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes at once on Escape with nothing typed', async () => {
    const user = userEvent.setup()
    const onClose = mount()

    await screen.findByRole('dialog', {
      name: copy.inviteTitle,
    })
    await user.keyboard('{Escape}')

    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1)
    })
  })

// turystack:if invite_link
  it('closes and hands the link once the invitation exists', async () => {
// turystack:else
  it('closes and says so once the invitation is sent', async () => {
// turystack:end
    const user = userEvent.setup()

// turystack:if invite_link
    send.mockResolvedValue({
      ...makeInvitation(),
      link: 'https://auth.acme.test/invitation?token=k3Jf9xQ2',
    })
// turystack:else
    send.mockResolvedValue(makeInvitation())
// turystack:end

    const onClose = mount()

    await user.click(
      await screen.findByRole('combobox', {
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
      '__INVITED_VALUE__{Enter}',
    )

    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1)
    })
// turystack:if invite_email || invite_whatsapp
    expect(toast.success).toHaveBeenCalled()
// turystack:end
// turystack:if invite_link
    expect(
      await screen.findByRole('button', {
        name: copy.copyLink,
      }),
    ).toBeDefined()
// turystack:end
  })

  it('holds no form while closed', () => {
    renderWithProviders(<InvitationDialog onClose={vi.fn()} open={false} />, {
      permissions: READ,
    })

    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
