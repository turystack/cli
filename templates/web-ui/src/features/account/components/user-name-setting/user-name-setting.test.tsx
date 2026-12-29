import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from '@turystack/react-ui'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'

import { UserNameSetting } from '@/features/account/components/user-name-setting/user-name-setting.js'
import { reportError } from '@/support/report-error/report-error.js'
import { messages } from '@/support/test/messages.js'
import { SHIPPED_PERMISSION_KEYS } from '@/support/shipped-permissions/shipped-permissions.constants.js'

vi.mock('@/support/report-error/report-error.js', () => ({
  reportError: vi.fn(),
}))

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const onUpdateProfile = vi.fn(() => new Promise<unknown>(() => undefined))
const copy = messages.iam.profile.name
const details = messages.iam.profile.details
const changeName = details.changeOf.replace('{field}', copy.label)

function mount() {
  return renderWithProviders(
    <UserNameSetting
      audience="__ROLE_APP__"
      onUpdateProfile={onUpdateProfile}
      profileName="Ana Ribeiro"
    />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )
}

async function openDialog() {
  await userEvent.setup().click(
    screen.getByRole('button', {
      name: changeName,
    }),
  )

  return screen.findByRole('dialog')
}

async function rename(name: string) {
  const user = userEvent.setup()
  const dialog = await openDialog()
  const field = within(dialog).getByRole('textbox', {
    name: copy.label,
  })

  await user.clear(field)

  if (name) {
    await user.type(field, name)
  }

  await user.click(
    within(dialog).getByRole('button', {
      name: copy.submit,
    }),
  )

  return dialog
}

describe('UserNameSetting', () => {
  it('reads the name as a row with its mark and a Change on the right, no field open', () => {
    mount()

    expect(screen.getByText('Ana Ribeiro')).toBeDefined()
    expect(
      screen.getByRole('button', {
        name: changeName,
      }).textContent,
    ).toBe(details.change)
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('opens a dialog editing the name alone, holding the name it has', async () => {
    mount()

    const dialog = await openDialog()

    expect(within(dialog).getByText(copy.title)).toBeDefined()
    expect(within(dialog).getAllByRole('textbox')).toHaveLength(1)
    expect(
      within(dialog).getByRole('textbox', {
        name: copy.label,
      }),
    ).toHaveProperty('value', 'Ana Ribeiro')
  })

  it('saves the name typed, and nothing else, then closes and says so', async () => {
    onUpdateProfile.mockResolvedValue(undefined)

    mount()
    await rename('Ana Souza')

    await vi.waitFor(() => {
      expect(onUpdateProfile).toHaveBeenCalledWith({
        name: 'Ana Souza',
      })
    })
    await vi.waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(copy.saved)
    })
    await vi.waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })

  it('asks nothing when the name is the one it held', async () => {
    mount()
    await rename('Ana Ribeiro')

    expect(onUpdateProfile).not.toHaveBeenCalled()
  })

  it('refuses a name that is not one, without asking the API', async () => {
    mount()
    await rename('')

    expect(await screen.findByText(copy.invalid)).toBeDefined()
    expect(onUpdateProfile).not.toHaveBeenCalled()
  })

  it('keeps the dialog open with the refusal of the API in it', async () => {
    onUpdateProfile.mockRejectedValue(
      apiFailure(400, 'validation.invalid_payload', 'Invalid payload'),
    )

    mount()

    const dialog = await rename('Ana Souza')

    expect(
      await within(dialog).findByText(messages.validation.errors.invalid_payload),
    ).toBeDefined()
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('reports a failure nobody expected and says it in a toast', async () => {
    const failure = apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable')

    onUpdateProfile.mockRejectedValue(failure)

    mount()
    await rename('Ana Souza')

    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(copy.notSaved, {
        description: messages.app.errors.service_unavailable,
      })
    })
    expect(reportError).toHaveBeenCalledWith(failure)
  })

  it('has no accessibility violations, with a refusal in the dialog @axe-clean', async () => {
    const { baseElement } = mount()

    await rename('')
    await screen.findByText(copy.invalid)

    expect(await axe(baseElement)).toHaveNoViolations()
  })

  it('stays on screen, inert, for a person without the permission @denial-visible', () => {
    renderWithProviders(
      <UserNameSetting
        audience="__ROLE_APP__"
        onUpdateProfile={onUpdateProfile}
        profileName="Ana Ribeiro"
      />,
    )

    expect(
      screen
        .getByRole('button', {
          name: changeName,
        })
        .getAttribute('aria-disabled'),
    ).toBe('true')
  })
})
