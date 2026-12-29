import { vi } from 'vitest'

import type { UserAvatarUpload } from '@/features/account/hooks/use-user-avatar-file/use-user-avatar-file.types.js'

export function makePhoto(name = 'ana.png'): File {
  return new File(
    [
      'photo',
    ],
    name,
    {
      type: 'image/png',
    },
  )
}

/** A storage that takes every photo at once. */
export function makeUserAvatarUpload(
  overrides: Partial<UserAvatarUpload> = {},
): UserAvatarUpload {
  return {
    accept: [
      'image/png',
      'image/jpeg',
      'image/webp',
    ],
    maxSize: 5 * 1024 * 1024,
    send: vi.fn((file: File) =>
      Promise.resolve(`temp/usr_1/user-avatar/${file.name}`),
    ),
    ...overrides,
  }
}

/** jsdom gives a file no address of its own. */
export function stubPreviews(): void {
  vi.stubGlobal(
    'URL',
    Object.assign(
      class extends URL {},
      {
        createObjectURL: (file: File) => `blob:${file.name}`,
        revokeObjectURL: () => undefined,
      },
    ),
  )
}
