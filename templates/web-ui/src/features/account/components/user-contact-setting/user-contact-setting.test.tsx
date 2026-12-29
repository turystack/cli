// turystack:file-if email && !email_proof || phone && !phone_proof
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import { describe, expect, it, vi } from 'vitest'

import { UserContactSetting } from '@/features/account/components/user-contact-setting/user-contact-setting.js'
import { messages } from '@/support/test/messages.js'
import { SHIPPED_PERMISSION_KEYS } from '@/support/shipped-permissions/shipped-permissions.constants.js'

const onUpdateProfile = vi.fn(() => new Promise<unknown>(() => undefined))
const copy = messages.iam.profile.contact
const details = messages.iam.profile.details
// turystack:if phone && !phone_proof
const HELD = '+5511998877665'
const NEXT = '+5511987654321'
// turystack:else
const HELD = 'ana@acme.test'
const NEXT = 'ana.nova@acme.test'
// turystack:end

async function change(contact: string) {
  const user = userEvent.setup()

  renderWithProviders(
    <UserContactSetting
      audience="__ROLE_APP__"
      contact={HELD}
      onUpdateProfile={onUpdateProfile}
    />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )
  await user.click(
    screen.getByRole('button', {
      name: details.changeOf.replace('{field}', details.__UNPROVED_CONTACT__),
    }),
  )

  const dialog = within(await screen.findByRole('dialog'))
  const field = dialog.getByRole('textbox')

  await user.clear(field)
  await user.type(field, contact)
  await user.click(
    dialog.getByRole('button', {
      name: copy.submit,
    }),
  )

  return dialog
}

describe('UserContactSetting', () => {
  it('saves the contact typed, and nothing else', async () => {
    onUpdateProfile.mockResolvedValue(undefined)

    await change(NEXT)

    await vi.waitFor(() => {
      expect(onUpdateProfile).toHaveBeenCalledWith({
        __UNPROVED_CONTACT__: NEXT,
      })
    })
  })

  it('refuses a contact that is not one, without asking the API', async () => {
    await change('+12')

    expect(await screen.findByText(copy.invalid)).toBeDefined()
    expect(onUpdateProfile).not.toHaveBeenCalled()
  })

  it('keeps the dialog open with the refusal of the API in it', async () => {
    onUpdateProfile.mockRejectedValue(
      apiFailure(409, 'iam.__UNPROVED_CONTACT___taken', 'Taken'),
    )

    const dialog = await change(NEXT)

    expect(
      await dialog.findByText(messages.iam.errors.__UNPROVED_CONTACT___taken),
    ).toBeDefined()
  })

  it('stays on screen, inert, for a person without the permission @denial-visible', () => {
    renderWithProviders(
      <UserContactSetting
        audience="__ROLE_APP__"
        contact={HELD}
        onUpdateProfile={onUpdateProfile}
      />,
    )

    expect(
      screen
        .getByRole('button', {
          name: details.changeOf.replace('{field}', details.__UNPROVED_CONTACT__),
        })
        .getAttribute('aria-disabled'),
    ).toBe('true')
  })
})
