import { isUnexpected, useErrorText } from '@turystack/react-i18n'
import { Form, Select, toast } from '@turystack/react-ui'
import { useMemo, useState } from 'react'
import { useTranslations } from 'use-intl'

import type { UserTimeZoneSettingProps } from '@/features/account/components/user-time-zone-setting/user-time-zone-setting.types.js'
import {
  listedTimeZoneSpelling,
  refusesTheTimeZone,
  userTimeZoneOptions,
} from '@/features/account/support/user-time-zone-options/user-time-zone-options.js'
import { usePermissionReason } from '@/hooks/use-permission-reason/use-permission-reason.js'
import { reportError } from '@/support/report-error/report-error.js'

/**
 * The zone a person's dates are shown in, changed in place and at once: the
 * pick shows before the save answers (an optimistic update), and the app
 * hands the saved profile back down — the dates on screen follow
 * (`useUserProfileTimeZone`). A save that fails puts the zone the profile
 * still holds back. A refusal (4xx) is the person's to read, under the
 * field, in the zone's own words when the API refused the zone itself; a
 * failure nobody expected (5xx, network) is a toast plus a report.
 */
export function UserTimeZoneSetting({
  audience,
  onUpdateProfile,
  value,
}: UserTimeZoneSettingProps) {
  const t = useTranslations('iam.profile')
  const errorText = useErrorText()
  const update = usePermissionReason([
    `${audience}:profile.update`,
  ])
  const [refused, setRefused] = useState<unknown>(undefined)
  const [chosen, setChosen] = useState<string | null>(null)
  const options = useMemo(
    () => userTimeZoneOptions(value),
    [
      value,
    ],
  )
  const selected = chosen ?? listedTimeZoneSpelling(value)

  async function save(timeZone: string) {
    setChosen(timeZone)

    try {
      await onUpdateProfile({
        time_zone: timeZone,
      })
    } catch (error) {
      setChosen(null)

      const unexpected = isUnexpected(error)

      if (unexpected) {
        reportError(error)
        toast.error(t('zone.notSaved'), {
          description: errorText(error),
        })

        return
      }

      setRefused(error)

      return
    }

    setChosen(null)
  }

  function handleChange(next: string | null) {
    if (next === null || next === selected) {
      return
    }

    setRefused(undefined)
    void save(next)
  }

  function refusal(): string | undefined {
    if (refused === undefined) {
      return undefined
    }

    const zoneRefused = refusesTheTimeZone(refused)

    return zoneRefused ? t('zone.invalid') : errorText(refused)
  }

  return (
    <Form.Field
      error={refusal()}
      label={t('zone.label')}
      tooltip={t('zone.tooltip')}
    >
      <Select
        clearable={false}
        disabledReason={update.reason}
        mode="single"
        onChange={handleChange}
        optionLabel="label"
        optionValue="value"
        options={options}
        placeholder={t('zone.placeholder')}
        searchable
        searchPlaceholder={t('zone.search')}
        value={selected}
      />
    </Form.Field>
  )
}
