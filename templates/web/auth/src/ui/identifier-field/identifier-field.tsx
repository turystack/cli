// turystack:file-if phone_proof && sign_in_password || phone_proof && sign_in_code
// turystack:if identify_email && identify_phone
import { useState } from 'react'
// turystack:end
import { useTranslations } from 'use-intl'

// turystack:if identify_email && identify_phone
import { Flex, Form, Input, SegmentedControl } from '@turystack/react-ui'
// turystack:else
// turystack:if identify_phone
import { Form } from '@turystack/react-ui'
// turystack:else
import { Form, Input } from '@turystack/react-ui'
// turystack:end
// turystack:end

// turystack:if identify_phone
import { PhoneNumberInput } from '__SCOPE__/web-ui'
// turystack:end
// turystack:if identify_email && identify_phone
import type {
  IdentifierFieldProps,
  IdentifierKind,
  IdentifierKindOption,
} from '@/ui/identifier-field/identifier-field.types'
// turystack:else
import type { IdentifierFieldProps } from '@/ui/identifier-field/identifier-field.types'
// turystack:end

// turystack:if identify_email && identify_phone
/** What a person signs in with: the phone or the e-mail of the account, as they choose. */
// turystack:else
// turystack:if identify_phone
/** What a person signs in with: the phone of the account. */
// turystack:else
/** What a person signs in with: the e-mail of the account. */
// turystack:end
// turystack:end
export function IdentifierField({
  invalid,
// turystack:if sign_in_password && phone_proof && email_proof && sign_in_email_code && !sign_in_phone_code || sign_in_password && phone_proof && email_proof && !sign_in_email_code && sign_in_phone_code
  kind: only,
// turystack:end
  name,
  onBlur,
  onChange,
  value,
}: IdentifierFieldProps) {
  const t = useTranslations('iam.signIn.identifier')
// turystack:if identify_email && identify_phone
// turystack:if sign_in_password && phone_proof && email_proof && sign_in_email_code && !sign_in_phone_code || sign_in_password && phone_proof && email_proof && !sign_in_email_code && sign_in_phone_code
  const [kind, setKind] = useState<IdentifierKind>(
    only ?? (value.startsWith('+') ? 'phone' : '__SIGN_IN_CONTACT__'),
  )
// turystack:else
  const [kind, setKind] = useState<IdentifierKind>(
    value.startsWith('+') ? 'phone' : '__SIGN_IN_CONTACT__',
  )
// turystack:end
  const options: IdentifierKindOption[] = [
    {
      kind: 'email',
      label: t('email.label'),
    },
    {
      kind: 'phone',
      label: t('phone.label'),
    },
  ]

  function handleKindChange(next: IdentifierKind) {
    setKind(next)
    onChange('')
  }

  return (
    <Flex align="stretch" direction="column" gap="sm">
{/* turystack:if sign_in_password && phone_proof && email_proof && sign_in_email_code && !sign_in_phone_code || sign_in_password && phone_proof && email_proof && !sign_in_email_code && sign_in_phone_code */}
      {only === undefined ? (
      <SegmentedControl
        ariaLabel={t('label')}
        block
        onChange={handleKindChange}
        optionLabel="label"
        options={options}
        optionValue={(option): IdentifierKind => option.kind}
        value={kind}
      />
      ) : null}
{/* turystack:else */}
      <SegmentedControl
        ariaLabel={t('label')}
        block
        onChange={handleKindChange}
        optionLabel="label"
        options={options}
        optionValue={(option): IdentifierKind => option.kind}
        value={kind}
      />
{/* turystack:end */}
      {kind === 'phone' ? (
        <Form.Field
          error={invalid ? t('phone.invalid') : undefined}
          label={t('phone.label')}
        >
          <PhoneNumberInput
            name={name}
            onBlur={onBlur}
            onChange={onChange}
            placeholder={t('phone.placeholder')}
            value={value}
          />
        </Form.Field>
      ) : (
        <Form.Field
          error={invalid ? t('email.invalid') : undefined}
          label={t('email.label')}
        >
          <Input
            autoComplete="email"
            inputMode="email"
            name={name}
            onBlur={onBlur}
            onChange={(next) => onChange(next ?? '')}
            placeholder={t('email.placeholder')}
            value={value}
          />
        </Form.Field>
      )}
    </Flex>
  )
// turystack:else

// turystack:if identify_phone
  return (
    <Form.Field
      error={invalid ? t('phone.invalid') : undefined}
      label={t('phone.label')}
    >
      <PhoneNumberInput
        name={name}
        onBlur={onBlur}
        onChange={onChange}
        placeholder={t('phone.placeholder')}
        value={value}
      />
    </Form.Field>
  )
// turystack:else
  return (
    <Form.Field
      error={invalid ? t('email.invalid') : undefined}
      label={t('email.label')}
    >
      <Input
        autoComplete="email"
        inputMode="email"
        name={name}
        onBlur={onBlur}
        onChange={(next) => onChange(next ?? '')}
        placeholder={t('email.placeholder')}
        value={value}
      />
    </Form.Field>
  )
// turystack:end
// turystack:end
}
