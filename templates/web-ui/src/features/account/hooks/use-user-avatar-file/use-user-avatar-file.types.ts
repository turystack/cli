import type { UploaderItem, UploaderProps } from '@turystack/react-ui'

/** How the app sends a photo to its storage: what it takes, and the sending itself. */
export type UserAvatarUpload = {
  /** The image types the API signs. */
  accept: string[]
  /** The largest photo the API signs, in bytes. */
  maxSize: number
  /** Sends the file and answers the key the profile takes; it rejects with what refused it. */
  send: (
    file: File,
    options: {
      onProgress: (percentage: number) => void
      signal: AbortSignal
    },
  ) => Promise<string>
}

export type ChosenUserAvatarFile = Pick<
  UploaderItem,
  'error' | 'progress' | 'status'
> & {
  file: File
  /** What the profile takes, once the storage has the file. */
  key?: string
}

export type UserAvatarFile = {
  key: string | undefined
  /** The chosen image, readable on this page alone. */
  preview: string | undefined
  uploader: Pick<
    UploaderProps,
    'items' | 'onCancel' | 'onRemove' | 'onReplace' | 'onRetry' | 'onSelect'
  >
  uploading: boolean
}
