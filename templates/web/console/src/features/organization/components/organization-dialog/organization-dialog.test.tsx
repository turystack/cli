import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import { OrganizationDialog } from './organization-dialog'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { getOrganization } from '@/~sdk/organization/get-organization'
import { updateOrganization } from '@/~sdk/organization/update-organization'
import messages from '@/i18n/__BASE_LOCALE__/index'

const READ: PermissionId[] = [
  'console:organization.read',
]

const read = vi.fn()
const update = vi.fn()

answerWith(getOrganization, read)

answerWith(updateOrganization, update)

const copy = messages.iam.organization
const ORGANIZATION = {
  created_at: '2026-08-12T10:00:00.000Z',
  name: 'Ribeiro Turismo',
  organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
  slug: 'ribeiro-turismo',
  status: 'active',
  // turystack:if workspaces
  workspace_mode: 'single',
  // turystack:end
}

function mount(onClose = vi.fn()) {
  renderWithProviders(
    <OrganizationDialog onClose={onClose} open organization={ORGANIZATION} />,
    {
      permissions: [
        ...READ,
        'console:organization.update',
      ],
    },
  )

  return onClose
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('OrganizationDialog', () => {
  it('reads the organization into its form, and saves and closes', async () => {
    read.mockResolvedValue(ORGANIZATION)
    update.mockResolvedValue({
      ...ORGANIZATION,
      name: 'Ribeiro Viagens',
    })

    const onClose = mount()
    const user = userEvent.setup()
    const dialog = await screen.findByRole('dialog', {
      name: copy.editTitle,
    })
    const name = await within(dialog).findByRole('textbox', {
      name: copy.name,
    })

    await user.clear(name)
    await user.type(name, 'Ribeiro Viagens')
    await user.click(
      within(dialog).getByRole('button', {
        name: copy.save,
      }),
    )

    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalled()
    })
  })

  it('closes on cancel when nothing was typed', async () => {
    read.mockResolvedValue(ORGANIZATION)

    const onClose = mount()
    const dialog = await screen.findByRole('dialog')

    await userEvent.setup().click(
      await within(dialog).findByRole('button', {
        name: copy.cancel,
      }),
    )

    expect(onClose).toHaveBeenCalled()
  })

  it('says a failed read in its words, with a retry', async () => {
    read.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )

    mount()

    expect(
      await screen.findByRole('button', {
        name: messages.app.actions.tryAgain,
      }),
    ).toBeDefined()
  })

  it('closes with Escape when nothing was typed', async () => {
    read.mockResolvedValue(ORGANIZATION)

    const onClose = mount()

    await screen.findByRole('dialog')
    await userEvent.setup().keyboard('{Escape}')

    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalled()
    })
  })
})
