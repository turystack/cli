import type { ApplicationLocaleSwitcherProps } from '@/features/application/components/application-locale-switcher/application-locale-switcher.types.js'

export type ApplicationLanguageSettingProps = Pick<
  ApplicationLocaleSwitcherProps,
  'disabledReason' | 'onChange'
> & {
  /** The last save the API refused, said under the field. */
  refused?: unknown
}
