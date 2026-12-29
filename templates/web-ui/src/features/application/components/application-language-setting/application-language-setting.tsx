import { useErrorText } from '@turystack/react-i18n'
import { Form } from '@turystack/react-ui'
import { useTranslations } from 'use-intl'

import type { ApplicationLanguageSettingProps } from '@/features/application/components/application-language-setting/application-language-setting.types.js'
import { ApplicationLocaleSwitcher } from '@/features/application/components/application-locale-switcher/application-locale-switcher.js'

/**
 * The language as a field of the person's preferences: the screen changes at
 * once and the app saves it to the profile; a refusal of the API is said
 * under the field.
 */
export function ApplicationLanguageSetting({
  disabledReason,
  onChange,
  refused,
}: ApplicationLanguageSettingProps) {
  const t = useTranslations('app.locale')
  const errorText = useErrorText()

  return (
    <Form.Field
      error={refused === undefined ? undefined : errorText(refused)}
      label={t('label')}
    >
      <ApplicationLocaleSwitcher
        disabledReason={disabledReason}
        onChange={onChange}
        width="full"
      />
    </Form.Field>
  )
}
