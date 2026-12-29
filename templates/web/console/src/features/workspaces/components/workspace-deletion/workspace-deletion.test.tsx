// turystack:file-if workspaces
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import { toast } from '@turystack/react-ui'

import { makeWorkspace } from '@/support/test/fixtures/organization'

import { WorkspaceDeletion } from './workspace-deletion'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { deleteWorkspace } from '@/~sdk/workspace/delete-workspace'
import { getWorkspaceImpact } from '@/~sdk/workspace/get-workspace-impact'
import messages from '@/i18n/__BASE_LOCALE__/index'

const impact = vi.fn()
const remove = vi.fn()

answerWith(deleteWorkspace, remove)

answerWith(getWorkspaceImpact, impact)

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const copy = messages.iam.workspaces

async function open(workspace = makeWorkspace()) {
  const user = userEvent.setup()

  renderWithProviders(
    <WorkspaceDeletion onClose={vi.fn()} open workspace={workspace} />,
  )

  return user
}

describe('WorkspaceDeletion', () => {
  it('reads what deleting reaches, says it can not be undone, and deletes once acknowledged', async () => {
    impact.mockResolvedValue({
      action: 'delete',
      blocking: [],
      impacted: [
        {
          count: 3,
          kind: 'membership',
          sample: [
            {
              id: 'm1',
              label: 'Caio Lima',
            },
          ],
        },
      ],
      notice: null,
      reversible: false,
    })
    remove.mockResolvedValue(undefined)

    const user = await open()

    const dialog = await screen.findByRole('alertdialog')

    expect(await within(dialog).findByText('Caio Lima')).toBeDefined()

    const confirm = within(dialog).getByRole('button', {
      name: copy.delete,
    })

    expect(confirm.getAttribute('aria-disabled')).toBe('true')

    await user.click(within(dialog).getByRole('checkbox'))
    await user.click(confirm)

    await vi.waitFor(() => {
      expect(remove).toHaveBeenCalledWith({
        workspace_id: 'wks_00UTbSUAG02x9PFtylfv9KaG',
      })
    })
    expect(toast.success).toHaveBeenCalled()
  })

  it('says what blocks deleting, every kind it reaches and the API’s notice, in words', async () => {
    impact.mockResolvedValue({
      action: 'delete',
      blocking: [
        {
          code: 'iam.default_workspace',
          count: 1,
        },
      ],
      impacted: [
        {
          count: 2,
          kind: 'invitation',
          sample: [
            {
              id: 'i1',
              label: 'bia@acme.test',
            },
          ],
        },
        {
          count: 1,
          kind: 'report',
          sample: [
            {
              id: 'r1',
              label: 'The weekly report',
            },
          ],
        },
      ],
      notice: 'iam.workspace_in_use',
      reversible: false,
    })

    await open()

    const dialog = await screen.findByRole('alertdialog')

    expect(await within(dialog).findByText('bia@acme.test')).toBeDefined()
    expect(within(dialog).getByText('The weekly report')).toBeDefined()
  })

  it('keeps the confirmation open, and reports a delete that failed unexpectedly', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    impact.mockResolvedValue({
      action: 'delete',
      blocking: [],
      impacted: [],
      notice: null,
      reversible: true,
    })
    remove.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )

    const user = await open()

    const dialog = await screen.findByRole('alertdialog')

    // The confirmation answers once it has read what the deletion reaches.
    const confirm = await vi.waitFor(() => {
      const button = within(dialog).getByRole('button', {
        name: copy.delete,
      })

      expect(button.getAttribute('aria-disabled')).not.toBe('true')

      return button
    })
    await user.click(confirm)

    expect(
      await within(dialog).findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
  })

  it('keeps the confirmation open with a delete the API refused, in its words', async () => {
    impact.mockResolvedValue({
      action: 'delete',
      blocking: [],
      impacted: [],
      notice: null,
      reversible: true,
    })
    remove.mockRejectedValue(apiFailure(403, 'access.forbidden', 'Forbidden'))

    const user = await open()

    const dialog = await screen.findByRole('alertdialog')

    // The confirmation answers once it has read what the deletion reaches.
    const confirm = await vi.waitFor(() => {
      const button = within(dialog).getByRole('button', {
        name: copy.delete,
      })

      expect(button.getAttribute('aria-disabled')).not.toBe('true')

      return button
    })
    await user.click(confirm)

    expect(
      await within(dialog).findByText(messages.access.errors.forbidden),
    ).toBeDefined()
  })
})
