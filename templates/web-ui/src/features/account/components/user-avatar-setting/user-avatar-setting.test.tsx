import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast, useTuryMessages } from '@turystack/react-ui'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import {
  apiFailure,
  renderHookWithProviders,
  renderWithProviders,
} from '@turystack/react-testing'

import { UserAvatarSetting } from '@/features/account/components/user-avatar-setting/user-avatar-setting.js'
import type { UserAvatarSettingProps } from '@/features/account/components/user-avatar-setting/user-avatar-setting.types.js'
import type { UserAvatarUpload } from '@/features/account/hooks/use-user-avatar-file/use-user-avatar-file.types.js'
import { reportError } from '@/support/report-error/report-error.js'
import { SHIPPED_PERMISSION_KEYS } from '@/support/shipped-permissions/shipped-permissions.constants.js'
import {
  makePhoto,
  makeUserAvatarUpload,
  stubPreviews,
} from '@/support/test/fixtures/user-avatar.js'
import { messages } from '@/support/test/messages.js'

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

const copy = messages.iam.profile.photo
const changePhoto = messages.iam.profile.details.changeOf.replace(
  '{field}',
  copy.label,
)
const PHOTO_URL = 'https://files.acme.test/users/usr_1/ana.png'

function mount(
  avatarUrl: string | null = null,
  overrides: Partial<UserAvatarSettingProps> = {},
  permissions: readonly string[] = SHIPPED_PERMISSION_KEYS,
) {
  const save = vi.fn<UserAvatarSettingProps['onUpdateProfile']>(() =>
    Promise.resolve(),
  )
  const view = renderWithProviders(
    <UserAvatarSetting
      audience="__ROLE_APP__"
      onUpdateProfile={save}
      upload={makeUserAvatarUpload()}
      user={{
        avatar_url: avatarUrl,
        name: 'Ana Ribeiro',
      }}
      {...overrides}
    />,
    {
      permissions: [
        ...permissions,
      ],
    },
  )

  return {
    ...view,
    save,
    user: userEvent.setup(),
  }
}

function buttonOf(name: string) {
  return screen.getByRole('button', {
    name,
  })
}

async function pick(user: ReturnType<typeof userEvent.setup>, opener: string) {
  await user.click(buttonOf(opener))

  const dialog = await screen.findByRole('dialog', {
    name: copy.title,
  })

  await user.upload(within(dialog).getByTestId('uploader-input'), makePhoto())

  return dialog
}

function saveIn(dialog: HTMLElement) {
  return within(dialog).getByRole('button', {
    name: copy.submit,
  })
}

async function pressSave(
  user: ReturnType<typeof userEvent.setup>,
  dialog: HTMLElement,
) {
  await vi.waitFor(() => {
    expect(saveIn(dialog).getAttribute('aria-disabled')).not.toBe('true')
  })
  await user.click(saveIn(dialog))
}

describe('UserAvatarSetting', () => {
  beforeEach(() => {
    stubPreviews()
  })

  it('shows the initials and the way to send a photo to who has none', () => {
    mount()

    expect(screen.getByText('AR')).toBeDefined()
    expect(buttonOf(copy.sendLabel)).toBeDefined()
    expect(
      screen.queryByRole('button', {
        name: copy.removeLabel,
      }),
    ).toBeNull()
  })

  it('saves the photo that was sent, by its key, then closes and says so', async () => {
    const { save, user } = mount()
    const dialog = await pick(user, copy.sendLabel)

    await pressSave(user, dialog)

    expect(save).toHaveBeenCalledExactlyOnceWith({
      avatar_url: 'temp/usr_1/user-avatar/ana.png',
    })
    await vi.waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(copy.saved)
    })
    await vi.waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })

  it('holds the save with nothing picked, and while the photo is on its way', async () => {
    const { save, user } = mount(PHOTO_URL, {
      upload: makeUserAvatarUpload({
        send: () => new Promise(() => undefined),
      }),
    })

    await user.click(buttonOf(changePhoto))

    const dialog = await screen.findByRole('dialog')

    expect(saveIn(dialog).getAttribute('aria-disabled')).toBe('true')

    await user.upload(
      within(dialog).getByTestId('uploader-input'),
      makePhoto(),
    )
    expect(saveIn(dialog).getAttribute('aria-disabled')).toBe('true')

    await user.click(saveIn(dialog))
    expect(save).not.toHaveBeenCalled()
  })

  it('takes the photo through uploading, canceled, failed and saved, holding the save until it is there @upload-states', async () => {
    const send = vi
      .fn<UserAvatarUpload['send']>()
      .mockImplementationOnce((_file, { onProgress }) => {
        onProgress(40)

        return new Promise(() => undefined)
      })
      .mockRejectedValueOnce(
        apiFailure(400, 'validation.invalid_payload', 'Invalid payload'),
      )
      .mockResolvedValueOnce('temp/usr_1/user-avatar/ana.png')
    const { result: words } = renderHookWithProviders(() => useTuryMessages())
    const { cancelFile, replaceFile, retryFile } = words.current.uploader
    const { user } = mount(null, {
      upload: makeUserAvatarUpload({
        send,
      }),
    })
    const dialog = await pick(user, copy.sendLabel)
    const photo = within(dialog)

    function held() {
      return saveIn(dialog).getAttribute('aria-disabled') === 'true'
    }

    expect(
      (await photo.findByRole('progressbar')).getAttribute('aria-valuenow'),
    ).toBe('40')
    expect(held()).toBe(true)

    await user.click(
      photo.getByRole('button', {
        name: cancelFile('ana.png'),
      }),
    )
    expect(photo.queryByRole('progressbar')).toBeNull()
    expect(photo.getByText('ana.png')).toBeDefined()
    expect(held()).toBe(true)

    await user.click(
      photo.getByRole('button', {
        name: retryFile('ana.png'),
      }),
    )
    expect(
      await photo.findByText(messages.validation.errors.invalid_payload, {
        exact: false,
      }),
    ).toBeDefined()
    expect(photo.getByText('ana.png')).toBeDefined()
    expect(held()).toBe(true)

    await user.click(
      photo.getByRole('button', {
        name: retryFile('ana.png'),
      }),
    )
    expect(
      await photo.findByRole('button', {
        name: replaceFile('ana.png'),
      }),
    ).toBeDefined()
    expect(held()).toBe(false)
  })

  it('keeps the dialog open with the refusal of the API in it', async () => {
    const { save, user } = mount()

    save.mockRejectedValue(
      apiFailure(404, 'storage.object_not_found', 'Object not found'),
    )

    const dialog = await pick(user, copy.sendLabel)

    await pressSave(user, dialog)

    expect(
      await within(dialog).findByText(messages.storage.errors.object_not_found),
    ).toBeDefined()
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('reports a save that failed unexpectedly, and says it in a toast', async () => {
    const failure = apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable')
    const { save, user } = mount()

    save.mockRejectedValue(failure)
    await pressSave(user, await pick(user, copy.sendLabel))

    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(copy.notSaved, {
        description: messages.app.errors.service_unavailable,
      })
    })
    expect(reportError).toHaveBeenCalledWith(failure)
  })

  it('asks before throwing away a photo that was picked', async () => {
    const { user } = mount()
    const dialog = await pick(user, copy.sendLabel)

    await user.click(
      within(dialog).getByRole('button', {
        name: copy.cancel,
      }),
    )

    expect(await screen.findByRole('alertdialog')).toBeDefined()
  })

  it('removes the photo after the confirmation, and says so', async () => {
    const { save, user } = mount(PHOTO_URL)

    await user.click(buttonOf(copy.removeLabel))

    const confirmation = await screen.findByRole('alertdialog', {
      name: copy.removeTitle,
    })

    await user.click(
      within(confirmation).getByRole('button', {
        name: copy.remove,
      }),
    )

    expect(save).toHaveBeenCalledExactlyOnceWith({
      avatar_url: null,
    })
    await vi.waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(copy.removed)
    })
  })

  it('keeps the confirmation open when the photo could not be removed', async () => {
    const { save, user } = mount(PHOTO_URL)

    save.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )
    await user.click(buttonOf(copy.removeLabel))

    const confirmation = await screen.findByRole('alertdialog')

    await user.click(
      within(confirmation).getByRole('button', {
        name: copy.remove,
      }),
    )

    expect(
      await within(confirmation).findByText(
        messages.app.errors.service_unavailable,
      ),
    ).toBeDefined()
  })

  it('stays on screen, inert, for a person without the permission @denial-visible', () => {
    mount(PHOTO_URL, {}, [])

    expect(buttonOf(changePhoto).getAttribute('aria-disabled')).toBe('true')
    expect(buttonOf(copy.removeLabel).getAttribute('aria-disabled')).toBe(
      'true',
    )
  })

  it('has no accessibility violations, the dialog open @axe-clean', async () => {
    const { baseElement, user } = mount()

    await pick(user, copy.sendLabel)

    expect(await axe(baseElement)).toHaveNoViolations()
  })
})
