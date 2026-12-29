import { isUnexpected, useErrorText } from '@turystack/react-i18n'
import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'use-intl'

import type {
  ChosenUserAvatarFile,
  UserAvatarFile,
  UserAvatarUpload,
} from '@/features/account/hooks/use-user-avatar-file/use-user-avatar-file.types.js'
import { reportError } from '@/support/report-error/report-error.js'

/** The control holds one file at a time. */
const AVATAR_ITEM_ID = 'user-avatar'

/**
 * The one photo being chosen: it is sent as soon as it is picked, and its key
 * waits for the save. Sending another, canceling or leaving stops the one on
 * its way, whose answer no longer counts.
 */
export function useUserAvatarFile(
  send: UserAvatarUpload['send'],
): UserAvatarFile {
  const t = useTranslations('iam.profile.photo')
  const errorText = useErrorText()
  const [chosen, setChosen] = useState<ChosenUserAvatarFile>()
  const [preview, setPreview] = useState<string>()
  const transfer = useRef<AbortController>(undefined)
  const file = chosen?.file

  useEffect(
    () => () => {
      transfer.current?.abort()
    },
    [],
  )

  useEffect(() => {
    if (file === undefined) {
      return
    }

    const address = URL.createObjectURL(file)

    setPreview(address)

    return () => {
      URL.revokeObjectURL(address)
      setPreview(undefined)
    }
  }, [
    file,
  ])

  async function start(next: File) {
    const current = new AbortController()

    function settle(state: Omit<ChosenUserAvatarFile, 'file'>) {
      if (!current.signal.aborted) {
        setChosen({
          ...state,
          file: next,
        })
      }
    }

    transfer.current?.abort()
    transfer.current = current
    settle({
      status: 'uploading',
    })

    try {
      const key = await send(next, {
        onProgress: (progress) => {
          settle({
            progress,
            status: 'uploading',
          })
        },
        signal: current.signal,
      })

      settle({
        key,
        status: 'saved',
      })
    } catch (error) {
      if (current.signal.aborted) {
        return
      }

      const unexpected = isUnexpected(error)

      if (unexpected) {
        reportError(error)
      }

      settle({
        error: unexpected ? t('notSent') : errorText(error),
        status: 'failed',
      })
    }
  }

  function handleSelect([first]: File[]) {
    if (first) {
      void start(first)
    }
  }

  function handleReplace(_id: string, next: File) {
    void start(next)
  }

  function handleRetry() {
    if (file) {
      void start(file)
    }
  }

  function handleCancel() {
    transfer.current?.abort()

    if (file) {
      setChosen({
        file,
        status: 'canceled',
      })
    }
  }

  function handleRemove() {
    transfer.current?.abort()
    setChosen(undefined)
  }

  return {
    key: chosen?.key,
    preview,
    uploader: {
      items: chosen
        ? [
            {
              error: chosen.error,
              id: AVATAR_ITEM_ID,
              name: chosen.file.name,
              progress: chosen.progress,
              size: chosen.file.size,
              status: chosen.status,
            },
          ]
        : [],
      onCancel: handleCancel,
      onRemove: handleRemove,
      onReplace: handleReplace,
      onRetry: handleRetry,
      onSelect: handleSelect,
    },
    uploading: chosen?.status === 'uploading',
  }
}
