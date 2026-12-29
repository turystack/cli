import type { SelectSingleProps } from '@turystack/react-ui'

import type { ApplicationLocale } from '@/support/application-locales/application-locales.constants.js'

export type ApplicationLocaleOption = {
  label: string
  value: ApplicationLocale
}

/**
 * The single select's contract, less what the switcher manages: the
 * options and how they read, the value — always the locale on screen — its
 * name, and the clear control a language has no use for. `onChange` is the
 * select's own, `(value: ApplicationLocale | null) => void`.
 */
export type ApplicationLocaleSwitcherProps = Omit<
  SelectSingleProps<ApplicationLocaleOption, ApplicationLocale>,
  | 'ariaLabel'
  | 'clearable'
  | 'defaultValue'
  | 'mode'
  | 'optionLabel'
  | 'optionValue'
  | 'options'
  | 'outcome'
  | 'value'
>
