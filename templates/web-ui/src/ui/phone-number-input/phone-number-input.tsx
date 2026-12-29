// turystack:file-if phone
import { PhoneInput, type PhoneValue } from '@turystack/react-ui'
import { useState } from 'react'

import { PRODUCT_FORMAT } from '@/support/product-format/index.js'
import type { PhoneNumberInputProps } from '@/ui/phone-number-input/phone-number-input.types.js'

function phoneNumberOf(phone: PhoneValue | null): string {
  const digits = phone?.number.replace(/\D/gu, '') ?? ''

  if (digits === '') {
    return ''
  }

  const international = phone?.number.startsWith('+')

  return international ? `+${digits}` : `+${phone?.ddi ?? ''}${digits}`
}

/**
 * The phone field of the product: `PhoneInput` with the country of the
 * product, holding the number as the API takes it (`+5511…`).
 */
export function PhoneNumberInput({
  name,
  onBlur,
  onChange,
  placeholder,
  value,
}: PhoneNumberInputProps) {
  const [typed, setTyped] = useState<PhoneValue | null>(null)
  const typedNumber = phoneNumberOf(typed)
  const given =
    value === ''
      ? null
      : {
          iso: '',
          number: value,
        }

  function handleChange(next: PhoneValue | null) {
    setTyped(next)
    onChange(phoneNumberOf(next))
  }

  return (
    <PhoneInput
      autoComplete="tel"
      defaultCountry={PRODUCT_FORMAT.country}
      name={name}
      onBlur={onBlur}
      onChange={handleChange}
      placeholder={placeholder}
      value={typedNumber === value ? typed : given}
    />
  )
}
