// turystack:file-if workspaces
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import { toast } from '@turystack/react-ui'

import { makeWorkspace } from '@/support/test/fixtures/organization'

import { WorkspaceForm } from './workspace-form'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { createWorkspace } from '@/~sdk/workspace/create-workspace'
import { updateWorkspace } from '@/~sdk/workspace/update-workspace'
import messages from '@/i18n/__BASE_LOCALE__/index'

const create = vi.fn()
const rename = vi.fn()

answerWith(createWorkspace, create)

answerWith(updateWorkspace, rename)

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const copy = messages.iam.workspaces

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('WorkspaceForm', () => {
  it('creates a workspace with the name typed, and hands it up', async () => {
    const user = userEvent.setup()
    const onSaved = vi.fn()
    const saved = makeWorkspace()

    create.mockResolvedValue(saved)
    renderWithProviders(<WorkspaceForm mode="create" onSaved={onSaved} />)

    await user.type(
      screen.getByRole('textbox', {
        name: copy.name,
      }),
      'Vendas',
    )
    await user.click(
      screen.getByRole('button', {
        name: copy.create,
      }),
    )

    await vi.waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith(saved)
    })
  })

  it('says a name already in use under the field', async () => {
    const user = userEvent.setup()
    const workspace = makeWorkspace()

    rename.mockRejectedValue(
      apiFailure(409, 'iam.workspace_already_exists', 'Workspace exists'),
    )
    renderWithProviders(<WorkspaceForm mode="rename" workspace={workspace} />)

    await user.click(
      screen.getByRole('button', {
        name: copy.rename,
      }),
    )

    expect(
      await screen.findByText(messages.iam.errors.workspace_already_exists),
    ).toBeDefined()
  })

  it('asks for a name, says a refusal above the form, and toasts a failure nobody expected', async () => {
    const user = userEvent.setup()

    renderWithProviders(<WorkspaceForm mode="create" />)

    await user.click(
      screen.getByRole('button', {
        name: copy.create,
      }),
    )

    expect(await screen.findByText(copy.nameRequired)).toBeDefined()

    create.mockRejectedValueOnce(
      apiFailure(403, 'access.forbidden', 'Forbidden'),
    )
    await user.type(
      screen.getByRole('textbox', {
        name: copy.name,
      }),
      'Vendas',
    )
    await user.click(
      screen.getByRole('button', {
        name: copy.create,
      }),
    )

    expect(
      await screen.findByText(messages.access.errors.forbidden),
    ).toBeDefined()

    create.mockRejectedValueOnce(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )
    await user.click(
      screen.getByRole('button', {
        name: copy.create,
      }),
    )

    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(copy.notSaved, {
        description: messages.app.errors.service_unavailable,
      })
    })
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = renderWithProviders(<WorkspaceForm mode="create" />)

    expect(await axe(container)).toHaveNoViolations()
  })
})
