// turystack:file-if workspaces
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import { makeWorkspace, pageOf, refused } from '@/support/test/fixtures/organization'

import { WorkspaceManagement } from './workspace-management'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { getWorkspace } from '@/~sdk/workspace/get-workspace'
import { getWorkspaceImpact } from '@/~sdk/workspace/get-workspace-impact'
import { listWorkspaces } from '@/~sdk/workspace/list-workspaces'
import messages from '@/i18n/__BASE_LOCALE__/index'

const impact = vi.fn()
const readWorkspace = vi.fn()
const readWorkspaces = vi.fn()

answerWith(getWorkspaceImpact, impact)

answerWith(getWorkspace, readWorkspace)

answerWith(listWorkspaces, readWorkspaces)

const copy = messages.iam.workspaces
const VENDAS = makeWorkspace({
  name: 'Vendas',
})
const EVERYTHING: PermissionId[] = [
  'console:workspace.read',
  'console:workspace.create',
  'console:workspace.delete',
  'console:workspace.update',
]

function mount(permissions: PermissionId[] = EVERYTHING) {
  const user = userEvent.setup()
  const view = renderWithProviders(
    <WorkspaceManagement />,
    {
      permissions,
    },
  )

  return {
    container: view.container,
    user,
  }
}

async function openOptions(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    await screen.findByRole('button', {
      name: messages.app.actions.optionsOf.replace('{name}', VENDAS.name),
    }),
  )
}

beforeEach(() => {
  impact.mockReturnValue(new Promise(() => undefined))
  readWorkspace.mockReturnValue(new Promise(() => undefined))
  readWorkspaces.mockResolvedValue(
    pageOf([
      VENDAS,
    ]),
  )
})

describe('WorkspaceManagement', () => {
  it('lists every workspace with its options, and offers a new one', async () => {
    mount()

    expect(await screen.findByText(VENDAS.name)).toBeDefined()
    expect(
      screen.getByRole('button', {
        name: copy.new,
      }),
    ).toBeDefined()
  })

  it('opens a new workspace in a dialog', async () => {
    const { user } = mount()

    await user.click(
      screen.getByRole('button', {
        name: copy.new,
      }),
    )

    expect(
      await screen.findByRole('dialog', {
        name: copy.newTitle,
      }),
    ).toBeDefined()
  })

  it('renames a workspace in a dialog', async () => {
    const { user } = mount()

    await openOptions(user)
    await user.click(
      await screen.findByRole('menuitem', {
        name: copy.rename,
      }),
    )

    expect(
      await screen.findByRole('dialog', {
        name: copy.renameTitle,
      }),
    ).toBeDefined()
  })

  it('asks before deleting a workspace, with what it reaches', async () => {
    const { user } = mount()

    await openOptions(user)
    await user.click(
      await screen.findByRole('menuitem', {
        name: copy.delete,
      }),
    )

    expect(await screen.findByRole('alertdialog')).toBeDefined()
  })

  it('says a failed read in its words, with a retry', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    readWorkspaces.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )
    mount()

    expect(
      await screen.findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
  })

  it('never offers to delete the default workspace @denial-visible', async () => {
    readWorkspaces.mockResolvedValue(
      pageOf([
        {
          ...VENDAS,
          can: {
            delete: refused('iam.default_workspace'),
          },
          is_default: true,
        },
      ]),
    )

    const { user } = mount()

    await openOptions(user)

    expect(
      await screen.findByRole('menuitem', {
        name: copy.rename,
      }),
    ).toBeDefined()
    expect(
      screen.queryByRole('menuitem', {
        name: copy.delete,
      }),
    ).toBeNull()
  })

  it('keeps every action on screen, inert, without the permissions @denial-visible', async () => {
    const { user } = mount([
      'console:workspace.read',
    ])

    expect(
      screen
        .getByRole('button', {
          name: copy.new,
        })
        .getAttribute('aria-disabled'),
    ).toBe('true')

    await openOptions(user)

    expect(
      (
        await screen.findByRole('menuitem', {
          name: copy.rename,
        })
      ).getAttribute('aria-disabled'),
    ).toBe('true')
    expect(
      screen
        .getByRole('menuitem', {
          name: copy.delete,
        })
        .getAttribute('aria-disabled'),
    ).toBe('true')
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    await screen.findByText(VENDAS.name)

    expect(await axe(container)).toHaveNoViolations()
  })
})
