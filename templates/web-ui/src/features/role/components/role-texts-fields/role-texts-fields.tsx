// turystack:file-if content_inputs
import { useTranslations } from 'use-intl'

import { Flex, Form, Input, Tabs, Textarea } from '@turystack/react-ui'

import {
  type ApplicationLocale,
  applicationLocaleNames,
  applicationLocales,
} from '@/support/application-locales/application-locales.constants.js'

import type { RoleTextsFieldsProps } from '@/features/role/components/role-texts-fields/role-texts-fields.types.js'
import { roleTextsIssuesOf } from '@/features/role/support/role-texts/role-texts.js'
import type {
  RoleTextsDraft,
  RoleTextsIssue,
} from '@/features/role/support/role-texts/role-texts.types.js'

/** A role's name and description, one tab of fields per language of the product. */
export function RoleTextsFields({
  language,
  onChange,
  onLanguageChange,
  showIssues = false,
  texts,
}: RoleTextsFieldsProps) {
  const t = useTranslations('iam.roles')
  const issues = showIssues ? roleTextsIssuesOf(texts) : []

  function handleLanguage(value: string) {
    const chosen = applicationLocales.find((locale) => locale === value)

    if (chosen) {
      onLanguageChange(chosen)
    }
  }

  function write(
    field: keyof RoleTextsDraft,
    locale: ApplicationLocale,
    text: string,
  ) {
    onChange({
      ...texts,
      [field]: {
        ...texts[field],
        [locale]: text,
      },
    })
  }

  function errorOf(
    field: RoleTextsIssue['field'],
    locale: ApplicationLocale,
  ): string | undefined {
    const issue = issues.find(
      (candidate) => candidate.field === field && candidate.locale === locale,
    )

    if (!issue) {
      return undefined
    }

    if (field === 'name') {
      return issue.reason === 'missing' ? t('nameRequired') : t('nameHint')
    }

    return issue.reason === 'missing'
      ? t('descriptionInEveryLanguage')
      : t('descriptionTooLong')
  }

  return (
    <Tabs block onChange={handleLanguage} value={language}>
      <Tabs.List ariaLabel={t('languages')}>
        {applicationLocales.map((locale) => (
          <Tabs.Trigger key={locale} value={locale}>
            {applicationLocaleNames[locale]}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {applicationLocales.map((locale) => (
        <Tabs.Content key={locale} value={locale}>
          <Flex direction="column" gap="md">
            <Form.Field
              description={t('nameHint')}
              error={errorOf('name', locale)}
              label={t('name')}
            >
              <Input
                autoComplete="off"
                onChange={(text) => write('name', locale, text ?? '')}
                placeholder={t('namePlaceholder')}
                value={texts.name[locale]}
              />
            </Form.Field>
            <Form.Field
              description={t('descriptionHint')}
              error={errorOf('description', locale)}
              label={t('descriptionLabel')}
            >
              <Textarea
                onChange={(text) => write('description', locale, text ?? '')}
                placeholder={t('descriptionPlaceholder')}
                rows={2}
                value={texts.description[locale]}
              />
            </Form.Field>
          </Flex>
        </Tabs.Content>
      ))}
    </Tabs>
  )
}
