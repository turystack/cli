// turystack:file-if sign_in_password
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useComponentMessages } from '@turystack/react-i18n'
import { toast } from '@turystack/react-ui'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import {
  apiFailure,
  renderHookWithProviders,
  renderWithProviders,
} from '@turystack/react-testing'

import {
  UserPasswordSetting,
  userPasswordChangeOf,
} from '@/features/account/components/user-password-setting/user-password-setting.js'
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

const change = vi.fn(() => new Promise<unknown>(() => undefined))

const copy = messages.iam.security.password
const STRONG = 'Vermelho-Girassol-1987'

function field(label: string) {
  return screen.getByLabelText(label)
}

async function fill(current: string, next: string, again = next) {
  const user = userEvent.setup()

  await user.click(
    screen.getByRole('button', {
      name: copy.change,
    }),
  )
  await screen.findByRole('dialog')

  if (current) {
    await user.type(field(copy.current), current)
  }

  await user.type(field(copy.new), next)
  await user.type(field(copy.confirmation), again)
  await user.click(
    screen.getByRole('button', {
      name: copy.submit,
    }),
  )
}

describe('userPasswordChangeOf', () => {
  it('leaves the current password out when the account has none yet', () => {
    expect(
      userPasswordChangeOf({
        confirmation: STRONG,
        current_password: '',
        password: STRONG,
      }),
    ).toEqual({
      password: STRONG,
    })
  })
})

describe('UserPasswordSetting', () => {
  it('changes the password with the current one, and says so', async () => {
    change.mockResolvedValue(undefined)

    renderWithProviders(
      <UserPasswordSetting
        audience="__ROLE_APP__"
        hasPassword
        onChangePassword={change}
      />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )
    await fill('the-old-one', STRONG)

    await vi.waitFor(() => {
      expect(change).toHaveBeenCalledWith({
        current_password: 'the-old-one',
        password: STRONG,
      })
    })
    expect(toast.success).toHaveBeenCalledWith(copy.saved)
  })

  it('refuses two passwords that differ, without asking the API', async () => {
    renderWithProviders(
      <UserPasswordSetting
        audience="__ROLE_APP__"
        hasPassword
        onChangePassword={change}
      />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )
    await fill('the-old-one', STRONG, `${STRONG}!`)

    expect(await screen.findByText(copy.mismatch)).toBeDefined()
    expect(change).not.toHaveBeenCalled()
  })

  it('puts a wrong current password next to its field', async () => {
    change.mockRejectedValue(
      apiFailure(400, 'iam.current_password_incorrect', 'Incorrect'),
    )

    renderWithProviders(
      <UserPasswordSetting
        audience="__ROLE_APP__"
        hasPassword
        onChangePassword={change}
      />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )
    await fill('not-it', STRONG)

    expect(
      await screen.findByText(messages.iam.errors.current_password_incorrect),
    ).toBeDefined()
    expect(toast.success).not.toHaveBeenCalled()
  })

  it('reports a failure nobody expected and says it in a toast', async () => {
    const failure = apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable')

    change.mockRejectedValue(failure)

    renderWithProviders(
      <UserPasswordSetting
        audience="__ROLE_APP__"
        hasPassword
        onChangePassword={change}
      />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )
    await fill('the-old-one', STRONG)

    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(copy.notSaved, {
        description: messages.app.errors.service_unavailable,
      })
    })
    expect(reportError).toHaveBeenCalledWith(failure)
  })

  it('refuses a weak password before asking the API, with the rule as the reason', async () => {
    renderWithProviders(
      <UserPasswordSetting
        audience="__ROLE_APP__"
        hasPassword
        onChangePassword={change}
      />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )
    await fill('the-old-one', 'short')

    expect((await screen.findAllByText(copy.hint)).length).toBeGreaterThan(0)
    expect(change).not.toHaveBeenCalled()
  })

  it('measures the new password as it is typed, in place of the rules', async () => {
    const strength = renderHookWithProviders(() => useComponentMessages()).result
      .current.passwordInput
    const user = userEvent.setup()

    renderWithProviders(
      <UserPasswordSetting
        audience="__ROLE_APP__"
        hasPassword
        onChangePassword={change}
      />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )
    await user.click(
      screen.getByRole('button', {
        name: copy.change,
      }),
    )
    await screen.findByRole('dialog')

    expect(screen.queryByText(copy.hint)).toBeNull()

    await user.type(field(copy.new), STRONG)

    expect(
      screen.getByText(
        new RegExp(`^(${strength.strong}|${strength.veryStrong})$`, 'u'),
      ),
    ).toBeDefined()
  })

  it('sets a first password without asking for a current one', async () => {
    change.mockResolvedValue(undefined)

    const user = userEvent.setup()

    renderWithProviders(
      <UserPasswordSetting
        audience="__ROLE_APP__"
        hasPassword={false}
        onChangePassword={change}
      />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )
    expect(screen.getByText(copy.none)).toBeDefined()
    await user.click(
      screen.getByRole('button', {
        name: copy.set,
      }),
    )
    const dialog = await screen.findByRole('dialog')

    expect(screen.queryByLabelText(copy.current)).toBeNull()

    await user.type(field(copy.new), STRONG)
    await user.type(field(copy.confirmation), STRONG)
    await user.click(
      within(dialog).getByRole('button', {
        name: copy.set,
      }),
    )

    await vi.waitFor(() => {
      expect(change).toHaveBeenCalledWith({
        password: STRONG,
      })
    })
    expect(toast.success).toHaveBeenCalledWith(copy.setSaved)
  })

  it('asks before dropping what was typed', async () => {
    const unsaved = renderHookWithProviders(() => useComponentMessages()).result
      .current.unsaved
    const user = userEvent.setup()

    renderWithProviders(
      <UserPasswordSetting
        audience="__ROLE_APP__"
        hasPassword
        onChangePassword={change}
      />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )
    await user.click(
      screen.getByRole('button', {
        name: copy.change,
      }),
    )
    await screen.findByRole('dialog')
    await user.type(field(copy.new), 'half')
    await user.click(
      screen.getByRole('button', {
        name: copy.cancel,
      }),
    )

    expect(await screen.findByText(unsaved.title)).toBeDefined()
    expect(change).not.toHaveBeenCalled()
  })

  it('closes at once when nothing was typed', async () => {
    const user = userEvent.setup()

    renderWithProviders(
      <UserPasswordSetting
        audience="__ROLE_APP__"
        hasPassword
        onChangePassword={change}
      />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )
    await user.click(
      screen.getByRole('button', {
        name: copy.change,
      }),
    )
    await screen.findByRole('dialog')
    await user.click(
      screen.getByRole('button', {
        name: copy.cancel,
      }),
    )

    await vi.waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })

  it('closes at once on Escape when nothing was typed', async () => {
    const user = userEvent.setup()

    renderWithProviders(
      <UserPasswordSetting
        audience="__ROLE_APP__"
        hasPassword
        onChangePassword={change}
      />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )
    await user.click(
      screen.getByRole('button', {
        name: copy.change,
      }),
    )
    await screen.findByRole('dialog')
    await user.keyboard('{Escape}')

    await vi.waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })

  it('says a refusal of the whole change above the form', async () => {
    change.mockRejectedValue(
      apiFailure(400, 'validation.invalid_payload', 'Invalid payload'),
    )

    renderWithProviders(
      <UserPasswordSetting
        audience="__ROLE_APP__"
        hasPassword
        onChangePassword={change}
      />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )
    await fill('the-current-one', STRONG)

    expect(
      await within(await screen.findByRole('dialog')).findByText(
        messages.validation.errors.invalid_payload,
      ),
    ).toBeDefined()
  })

  it('has no accessibility violations, with the dialog open @axe-clean', async () => {
    const user = userEvent.setup()
    const { baseElement } = renderWithProviders(
      <UserPasswordSetting
        audience="__ROLE_APP__"
        hasPassword
        onChangePassword={change}
      />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )

    await user.click(
      screen.getByRole('button', {
        name: copy.change,
      }),
    )
    await screen.findByRole('dialog')

    expect(await axe(baseElement)).toHaveNoViolations()
  })

  it('stays on screen, inert, for a person without the permission @denial-visible', () => {
    renderWithProviders(
      <UserPasswordSetting
        audience="__ROLE_APP__"
        hasPassword
        onChangePassword={change}
      />,
    )

    expect(
      screen
        .getByRole('button', {
          name: copy.change,
        })
        .getAttribute('aria-disabled'),
    ).toBe('true')
  })
})
