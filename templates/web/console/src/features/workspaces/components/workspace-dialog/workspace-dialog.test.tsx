// turystack:file-if workspaces
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import { type PermissionId, toast } from '@turystack/react-ui'

import { makeWorkspace } from '@/support/test/fixtures/organization'

import { WorkspaceDialog } from './workspace-dialog'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { createWorkspace } from '@/~sdk/workspace/create-workspace'
import { getWorkspace } from '@/~sdk/workspace/get-workspace'
import { updateWorkspace } from '@/~sdk/workspace/update-workspace'
import messages from '@/i18n/__BASE_LOCALE__/index'

const READ: PermissionId[] = [
  'console:workspace.read',
]

const one = vi.fn()
const create = vi.fn()
const rename = vi.fn()

answerWith(updateWorkspace, rename)

answerWith(getWorkspace, one)

answerWith(createWorkspace, create)

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const copy = messages.iam.workspaces

function field() {
  return screen.getByRole('textbox', {
    name: copy.name,
  })
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('the workspace dialog', () => {
  it('renames the workspace the address names, read by its id', async () => {
    one.mockResolvedValue(makeWorkspace())

    renderWithProviders(
      <WorkspaceDialog
        onClose={vi.fn()}
        openedWorkspaceId="wks_00UTbSUAG02x9PFtylfv9KaG"
      />,
      {
        permissions: READ,
      },
    )

    expect(
      await screen.findByRole('textbox', {
        name: copy.name,
      }),
    ).toHaveProperty('value', 'Finance')
    expect(one).toHaveBeenCalledWith({
      workspace_id: 'wks_00UTbSUAG02x9PFtylfv9KaG',
    })
  })

  it('names a new workspace at `new`, shows the format to type, and closes once saved', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()

    create.mockResolvedValue(
      makeWorkspace({
        name: 'Marketing',
      }),
    )

    renderWithProviders(
      <WorkspaceDialog onClose={onClose} openedWorkspaceId="new" />,
      {
        permissions: READ,
      },
    )

    expect(field().getAttribute('placeholder')).toBe(copy.namePlaceholder)
    expect(one).not.toHaveBeenCalled()

    await user.type(field(), 'Marketing')
    await user.click(
      screen.getByRole('button', {
        name: copy.create,
      }),
    )

    await vi.waitFor(() => {
      expect(create).toHaveBeenCalledWith({
        body: {
          name: 'Marketing',
        },
      })
    })
    expect(toast.success).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it('refuses a blank name without asking the API', async () => {
    const user = userEvent.setup()

    renderWithProviders(
      <WorkspaceDialog onClose={vi.fn()} openedWorkspaceId="new" />,
      {
        permissions: READ,
      },
    )

    await user.click(
      screen.getByRole('button', {
        name: copy.create,
      }),
    )

    expect(await screen.findByText(copy.nameRequired)).toBeDefined()
    expect(create).not.toHaveBeenCalled()
  })

  it('saves the new name of the workspace it renames, and closes', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()

    one.mockResolvedValue(makeWorkspace())
    rename.mockResolvedValue(
      makeWorkspace({
        name: 'Finanças',
      }),
    )
    renderWithProviders(
      <WorkspaceDialog
        onClose={onClose}
        openedWorkspaceId="wks_00UTbSUAG02x9PFtylfv9KaG"
      />,
      {
        permissions: READ,
      },
    )

    const name = await screen.findByRole('textbox', {
      name: copy.name,
    })

    await user.clear(name)
    await user.type(name, 'Finanças')
    await user.click(
      screen.getByRole('button', {
        name: copy.rename,
      }),
    )

    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1)
    })
    expect(toast.success).toHaveBeenCalled()
  })

  it('says a workspace it could not read, with a retry', async () => {
    one.mockRejectedValue(apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'))

    renderWithProviders(
      <WorkspaceDialog
        onClose={vi.fn()}
        openedWorkspaceId="wks_00UTbSUAG02x9PFtylfv9KaG"
      />,
      {
        permissions: READ,
      },
    )

    expect(
      await screen.findByRole('button', {
        name: messages.app.actions.tryAgain,
      }),
    ).toBeDefined()
  })

  it('closes at once on Escape with nothing typed', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()

    renderWithProviders(
      <WorkspaceDialog onClose={onClose} openedWorkspaceId="new" />,
      {
        permissions: READ,
      },
    )

    await screen.findByRole('dialog')
    await user.keyboard('{Escape}')

    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1)
    })
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { baseElement } = renderWithProviders(
      <WorkspaceDialog onClose={vi.fn()} openedWorkspaceId="new" />,
      {
        permissions: READ,
      },
    )

    await screen.findByRole('dialog')

    expect(await axe(baseElement)).toHaveNoViolations()
  })
})
