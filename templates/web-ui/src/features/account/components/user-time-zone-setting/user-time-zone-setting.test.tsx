import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'

import { UserTimeZoneSetting } from '@/features/account/components/user-time-zone-setting/user-time-zone-setting.js'
import { reportError } from '@/support/report-error/report-error.js'
import { messages } from '@/support/test/messages.js'
import { SHIPPED_PERMISSION_KEYS } from '@/support/shipped-permissions/shipped-permissions.constants.js'

vi.mock('@/support/report-error/report-error.js', () => ({
  reportError: vi.fn(),
}))

const onUpdateProfile = vi.fn(() => new Promise<unknown>(() => undefined))

function field() {
  return screen.getByRole('combobox', {
    name: messages.iam.profile.zone.label,
  })
}

async function pick(zone: string) {
  const user = userEvent.setup()

  await user.click(field())
  await user.click(
    await screen.findByRole('option', {
      name: zone,
    }),
  )
}

function mount(value: string) {
  return renderWithProviders(
    <UserTimeZoneSetting
      audience="__ROLE_APP__"
      onUpdateProfile={onUpdateProfile}
      value={value}
    />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )
}

describe('UserTimeZoneSetting', () => {
  it('shows the zone the profile holds, under its label', () => {
    mount('America/Sao_Paulo')

    expect(field().textContent).toContain('America/Sao Paulo')
  })

  it('saves the zone picked, and nothing else', async () => {
    onUpdateProfile.mockResolvedValue(undefined)

    mount('UTC')
    await pick('Asia/Tokyo')

    await vi.waitFor(() => {
      expect(onUpdateProfile).toHaveBeenCalledWith({
        time_zone: 'Asia/Tokyo',
      })
    })
  })

  it('saves nothing when the zone picked is the one it holds', async () => {
    mount('Asia/Tokyo')
    await pick('Asia/Tokyo')

    expect(screen.queryByRole('listbox')).toBeNull()
    expect(onUpdateProfile).not.toHaveBeenCalled()
  })

  it('shows the zone picked at once, before the save answers', async () => {
    onUpdateProfile.mockReturnValue(new Promise(() => undefined))

    mount('UTC')
    await pick('Asia/Tokyo')

    await vi.waitFor(() => {
      expect(field().textContent).toContain('Asia/Tokyo')
    })
  })

  it('puts back the zone the profile holds when the save fails', async () => {
    onUpdateProfile.mockRejectedValue(
      apiFailure(400, 'validation.invalid_payload', 'Invalid payload'),
    )

    mount('UTC')
    await pick('Asia/Tokyo')

    await screen.findByText(messages.validation.errors.invalid_payload)

    expect(field().textContent).toContain('UTC')
  })

  it('reports a failure nobody expected', async () => {
    const failure = apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable')

    onUpdateProfile.mockRejectedValue(failure)

    mount('UTC')
    await pick('Asia/Tokyo')

    await vi.waitFor(() => {
      expect(reportError).toHaveBeenCalledWith(failure)
    })
  })

  it('says, under the field, that the zone itself was refused', async () => {
    onUpdateProfile.mockRejectedValue(
      apiFailure(400, 'validation.invalid_payload', 'Invalid payload', {
        errors: [
          {
            code: 'invalid_time_zone',
            path: 'time_zone',
          },
        ],
      }),
    )

    mount('UTC')
    await pick('Asia/Tokyo')

    expect(
      await screen.findByText(messages.iam.profile.zone.invalid),
    ).toBeDefined()
  })

  it('says why under the field when the API refuses the request', async () => {
    onUpdateProfile.mockRejectedValue(
      apiFailure(400, 'validation.invalid_payload', 'Invalid payload'),
    )

    mount('UTC')
    await pick('Asia/Tokyo')

    expect(
      await screen.findByText(messages.validation.errors.invalid_payload),
    ).toBeDefined()
  })

  it('explains what the zone is for, beside its label', () => {
    mount('UTC')

    expect(
      screen.getByRole('button', {
        name: new RegExp(messages.iam.profile.zone.label, 'u'),
      }),
    ).toBeDefined()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount('UTC')

    expect(await axe(container)).toHaveNoViolations()
  })

  it('stays on screen, inert, for a person without the permission @denial-visible', () => {
    renderWithProviders(
      <UserTimeZoneSetting
        audience="__ROLE_APP__"
        onUpdateProfile={onUpdateProfile}
        value="UTC"
      />,
    )

    expect(field().getAttribute('aria-disabled')).toBe('true')
  })
})
