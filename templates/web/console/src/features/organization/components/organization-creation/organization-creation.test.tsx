// turystack:file-if !company_invite_only
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '@turystack/react-testing'

import { OrganizationCreation } from './organization-creation'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { createOrganization } from '@/~sdk/organization/create-organization'
import messages from '@/i18n/__BASE_LOCALE__/index'

const create = vi.fn()

answerWith(createOrganization, create)

const copy = messages.iam.organization

describe('OrganizationCreation', () => {
  it('founds the organization, closes, and hands it up to be entered', async () => {
    const onClose = vi.fn()
    const onCreated = vi.fn(() => Promise.resolve())
    const user = userEvent.setup()

    create.mockResolvedValue({
      name: 'Rota Sul',
      organization_id: 'org_00UTbSCJ702uW0G0DigW4WMC',
    })
    renderWithProviders(
      <OrganizationCreation onClose={onClose} onCreated={onCreated} open />,
    )

    const dialog = await screen.findByRole('dialog', {
      name: copy.newTitle,
    })

    await user.type(
      within(dialog).getByRole('textbox', {
        name: copy.name,
      }),
      'Rota Sul',
    )
    await user.click(
      within(dialog).getByRole('button', {
        name: copy.create,
      }),
    )

    await vi.waitFor(() => {
      expect(onCreated).toHaveBeenCalled()
    })
    expect(onClose).toHaveBeenCalled()
  })

  it('closes on cancel when nothing was typed', async () => {
    const onClose = vi.fn()

    renderWithProviders(
      <OrganizationCreation onClose={onClose} onCreated={vi.fn()} open />,
    )

    await userEvent.setup().click(
      await screen.findByRole('button', {
        name: copy.cancel,
      }),
    )

    expect(onClose).toHaveBeenCalled()
  })

  it('closes with Escape when nothing was typed', async () => {
    const onClose = vi.fn()

    renderWithProviders(
      <OrganizationCreation onClose={onClose} onCreated={vi.fn()} open />,
    )

    await screen.findByRole('dialog')
    await userEvent.setup().keyboard('{Escape}')

    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalled()
    })
  })
})
