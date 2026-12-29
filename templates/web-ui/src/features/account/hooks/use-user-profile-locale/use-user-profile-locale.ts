import { resolveLocale } from '@turystack/i18n'
import { useLatest } from '@turystack/react-hooks'
import {
  isUnexpected,
  useErrorText,
  useLocaleSwitch,
} from '@turystack/react-i18n'
import { toast } from '@turystack/react-ui'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'use-intl'

import type {
  UserProfileLocaleChange,
  UserProfileLocaleSave,
} from '@/features/account/hooks/use-user-profile-locale/use-user-profile-locale.types.js'
import {
  type ApplicationLocale,
  applicationBaseLocale,
  applicationLocales,
} from '@/support/application-locales/application-locales.constants.js'
import { reportError } from '@/support/report-error/report-error.js'

/** The locale on screen, as one of this repository's own. */
function useApplicationLocale(): ApplicationLocale {
  const locale = useLocale()

  return resolveLocale(locale, applicationLocales, applicationBaseLocale)
}

/**
 * Once signed in, the locale is the one the profile carries. It is adopted
 * once, when the profile first arrives — and only if the person has not
 * switched in the meantime: a choice made on screen wins over a profile that
 * was read before it. `undefined` is a profile still on its way.
 */
export function useUserProfileLocale(preferred: string | undefined): void {
  const locale = useApplicationLocale()
  const { adoptLocale } = useLocaleSwitch<ApplicationLocale>()
  const applied = useRef(false)

  useEffect(() => {
    if (applied.current || preferred === undefined) {
      return
    }

    applied.current = true

    const next = resolveLocale(preferred, applicationLocales, locale)

    if (next !== locale) {
      adoptLocale(next)
    }
  }, [
    adoptLocale,
    locale,
    preferred,
  ])
}

/**
 * The person's own switch: the screen changes at once, then the app saves it
 * to the profile (`onSave`).
 *
 * A save that fails reverts. The screen, the locale stored in this browser
 * and the profile are kept equal, so the screen goes back to the locale the
 * profile still holds (`saved`) — or, before the profile has arrived, the one
 * this load started in — and says why: next to the switch when the API
 * refused (4xx), as a toast plus a report when it failed (5xx, network).
 *
 * Only the last choice's failure reverts — an earlier one was already
 * superseded. `change` settles with the save: with the refusal when it
 * reverted, with nothing when it was kept, so a picker can close on success
 * and say why on a refusal. The app runs the saves one after another, so the profile ends
 * on the last choice even when the requests would race. The switch is not
 * disabled while a save is pending: a second choice is queued behind
 * the first rather than refused.
 */
export function useUserProfileLocaleChange({
  onSave,
  saved,
}: UserProfileLocaleSave): UserProfileLocaleChange {
  const locale = useApplicationLocale()
  const { switchLocale } = useLocaleSwitch<ApplicationLocale>()
  const errorText = useErrorText()
  const t = useTranslations('app')
  const [refused, setRefused] = useState<unknown>(undefined)
  const initial = useRef(locale)
  const latestChoice = useRef(0)
  const savedLocale = useLatest(saved)

  const revert = useCallback(
    (error: unknown) => {
      const held = savedLocale.current

      switchLocale(
        held === undefined
          ? initial.current
          : resolveLocale(held, applicationLocales, initial.current),
      )

      const unexpected = isUnexpected(error)

      if (unexpected) {
        reportError(error)
        toast.error(t('locale.notSaved'), {
          description: errorText(error),
        })

        return
      }

      setRefused(error)
    },
    [
      errorText,
      savedLocale,
      switchLocale,
      t,
    ],
  )

  const change = useCallback(
    (next: ApplicationLocale | null): Promise<unknown> => {
      if (next === null) {
        return Promise.resolve(undefined)
      }

      latestChoice.current += 1

      const choice = latestChoice.current

      setRefused(undefined)
      switchLocale(next)

      return onSave(next).then(
        () => undefined,
        (error: unknown) => {
          const superseded = choice !== latestChoice.current

          if (superseded) {
            return undefined
          }

          revert(error)

          return error
        },
      )
    },
    [
      onSave,
      revert,
      switchLocale,
    ],
  )

  return {
    change,
    refused,
  }
}
