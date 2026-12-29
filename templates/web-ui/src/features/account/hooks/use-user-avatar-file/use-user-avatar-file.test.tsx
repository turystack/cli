import { act, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiFailure, renderHookWithProviders } from '@turystack/react-testing'

import { useUserAvatarFile } from '@/features/account/hooks/use-user-avatar-file/use-user-avatar-file.js'
import type { UserAvatarUpload } from '@/features/account/hooks/use-user-avatar-file/use-user-avatar-file.types.js'
import { reportError } from '@/support/report-error/report-error.js'
import { makePhoto, stubPreviews } from '@/support/test/fixtures/user-avatar.js'
import { messages } from '@/support/test/messages.js'

vi.mock('@/support/report-error/report-error.js', () => ({
  reportError: vi.fn(),
}))

const KEY = 'temp/usr_1/user-avatar/ana.png'

function mount(send: UserAvatarUpload['send']) {
  return renderHookWithProviders(() => useUserAvatarFile(send))
}

describe('useUserAvatarFile', () => {
  beforeEach(() => {
    stubPreviews()
  })

  it('sends the file as it is picked, shows it, and keeps the key for the save', async () => {
    const send = vi.fn<UserAvatarUpload['send']>((_file, { onProgress }) => {
      onProgress(40)

      return Promise.resolve(KEY)
    })
    const { result } = mount(send)
    const photo = makePhoto()

    expect(result.current.key).toBeUndefined()
    expect(result.current.uploader.items).toEqual([])

    act(() => {
      result.current.uploader.onSelect([
        photo,
      ])
    })

    await waitFor(() => {
      expect(result.current.key).toBe(KEY)
    })
    expect(send).toHaveBeenCalledWith(photo, expect.anything())
    expect(result.current.preview).toBe('blob:ana.png')
    expect(result.current.uploading).toBe(false)
    expect(result.current.uploader.items[0]?.status).toBe('saved')
  })

  it('stops the sending on Cancel, and never takes its late answer', async () => {
    let answer: (key: string) => void = () => undefined
    let stopped: AbortSignal | undefined
    const { result } = mount((_file, { signal }) => {
      stopped = signal

      return new Promise((resolve) => {
        answer = resolve
      })
    })

    act(() => {
      result.current.uploader.onSelect([
        makePhoto(),
      ])
    })
    expect(result.current.uploading).toBe(true)

    act(() => {
      result.current.uploader.onCancel('user-avatar')
    })
    expect(stopped?.aborted).toBe(true)

    await act(async () => {
      answer(KEY)
      await Promise.resolve()
    })
    expect(result.current.key).toBeUndefined()
    expect(result.current.uploader.items[0]?.status).toBe('canceled')
  })

  it('says why the API refused the file, and sends it again on Retry', async () => {
    const send = vi
      .fn<UserAvatarUpload['send']>()
      .mockRejectedValueOnce(
        apiFailure(400, 'validation.invalid_payload', 'Invalid payload'),
      )
      .mockResolvedValueOnce(KEY)
    const { result } = mount(send)

    act(() => {
      result.current.uploader.onSelect([
        makePhoto(),
      ])
    })
    await waitFor(() => {
      expect(result.current.uploader.items[0]).toMatchObject({
        error: messages.validation.errors.invalid_payload,
        status: 'failed',
      })
    })
    expect(reportError).not.toHaveBeenCalled()

    act(() => {
      result.current.uploader.onRetry('user-avatar')
    })
    await waitFor(() => {
      expect(result.current.key).toBe(KEY)
    })
  })

  it('reports a sending that broke, in words of its own', async () => {
    const failure = new Error('cut')
    const { result } = mount(() => Promise.reject(failure))

    act(() => {
      result.current.uploader.onSelect([
        makePhoto(),
      ])
    })
    await waitFor(() => {
      expect(result.current.uploader.items[0]?.error).toBe(
        messages.iam.profile.photo.notSent,
      )
    })
    expect(reportError).toHaveBeenCalledWith(failure)
  })

  it('holds the last file picked, and none once it is removed', async () => {
    const send = vi.fn<UserAvatarUpload['send']>((file) =>
      Promise.resolve(`temp/usr_1/user-avatar/${file.name}`),
    )
    const { result } = mount(send)

    act(() => {
      result.current.uploader.onSelect([
        makePhoto(),
      ])
    })
    act(() => {
      result.current.uploader.onReplace('user-avatar', makePhoto('bia.png'))
    })
    await waitFor(() => {
      expect(result.current.key).toBe('temp/usr_1/user-avatar/bia.png')
    })

    act(() => {
      result.current.uploader.onRemove('user-avatar')
    })
    expect(result.current.key).toBeUndefined()
    expect(result.current.preview).toBeUndefined()
  })
})
