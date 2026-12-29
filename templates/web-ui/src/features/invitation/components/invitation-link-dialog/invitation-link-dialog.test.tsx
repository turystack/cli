// turystack:file-if invite_link
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { renderWithProviders } from '@turystack/react-testing'

import { messages } from '@/support/test/messages.js'

import { InvitationLinkDialog } from '@/features/invitation/components/invitation-link-dialog/invitation-link-dialog.js'

const copy = messages.iam.invitations
const LINK = 'https://auth.acme.test/invitation?token=k3Jf9xQ2'

describe('InvitationLinkDialog', () => {
  it('copies the link, whole', async () => {
    const user = userEvent.setup()

    renderWithProviders(
      <InvitationLinkDialog
        link={LINK}
        onClose={vi.fn()}
      />,
    )
    await user.click(
      screen.getByRole('button', {
        name: copy.copyLink,
      }),
    )

    expect(await navigator.clipboard.readText()).toBe(LINK)
  })

  it('closes from its own button', async () => {
    const onClose = vi.fn()

    renderWithProviders(
      <InvitationLinkDialog
        link={LINK}
        onClose={onClose}
      />,
    )
    await userEvent.setup().click(
      screen.getByRole('button', {
        name: copy.done,
      }),
    )

    expect(onClose).toHaveBeenCalled()
  })

  it('stays closed with no link', () => {
    renderWithProviders(
      <InvitationLinkDialog
        link={undefined}
        onClose={vi.fn()}
      />,
    )

    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('has no accessibility violations @axe-clean', async () => {
    renderWithProviders(
      <InvitationLinkDialog
        link={LINK}
        onClose={vi.fn()}
      />,
    )

    expect(await axe(document.body)).toHaveNoViolations()
  })
})
