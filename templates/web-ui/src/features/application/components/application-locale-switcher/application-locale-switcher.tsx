import { Select } from '@turystack/react-ui'
import { useLocale, useTranslations } from 'use-intl'

import {
  type ApplicationLocale,
  applicationBaseLocale,
  applicationLocaleNames,
  applicationLocales,
} from '@/support/application-locales/application-locales.constants.js'
import type {
  ApplicationLocaleOption,
  ApplicationLocaleSwitcherProps,
} from '@/features/application/components/application-locale-switcher/application-locale-switcher.types.js'

const options: ApplicationLocaleOption[] = applicationLocales.map(
  (locale) => ({
    label: applicationLocaleNames[locale],
    value: locale,
  }),
)

/**
 * The language switch of every application of this repository — signed in
 * or not: it asks for the language picked, and for nothing when the person
 * picks the one already on screen.
 */
export function ApplicationLocaleSwitcher({
  onChange,
  ...properties
}: ApplicationLocaleSwitcherProps) {
  const t = useTranslations('app')
  const locale = useLocale()
  const value =
    applicationLocales.find((candidate) => candidate === locale) ?? null

  function handleChange(next: ApplicationLocale | null) {
    if (next !== locale) {
      onChange?.(next)
    }
  }

  return (
    <Select
      width="auto"
      {...properties}
      ariaLabel={t('locale.label')}
      clearable={false}
      mode="single"
      onChange={handleChange}
      optionLabel="label"
      optionValue="value"
      options={options}
      placeholder={applicationLocaleNames[applicationBaseLocale]}
      value={value}
    />
  )
}
