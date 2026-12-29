// turystack:file-if phone
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '@turystack/react-testing'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { PhoneNumberInput } from '@/ui/phone-number-input/phone-number-input.js'

const onChange = vi.fn()

function PhoneField({ initial }: { initial: string }) {
  const [phone, setPhone] = useState(initial)

  function handleChange(next: string) {
    onChange(next)
    setPhone(next)
  }

  return (
    <PhoneNumberInput
      name="phone"
      onBlur={vi.fn()}
      onChange={handleChange}
      placeholder="11 99887-7665"
      value={phone}
    />
  )
}

describe('PhoneNumberInput', () => {
  it('hands back the number typed as the API takes it', async () => {
    renderWithProviders(<PhoneField initial="" />)

    await userEvent.setup().type(screen.getByRole('textbox'), '+5511998877665')

    expect(onChange).toHaveBeenLastCalledWith('+5511998877665')
  })

  it('shows the number it is given, and hands back nothing once cleared', async () => {
    renderWithProviders(<PhoneField initial="+5511998877665" />)

    const field = screen.getByRole('textbox')

    expect(field.getAttribute('value')?.replace(/\D/gu, '')).toContain(
      '11998877665',
    )

    await userEvent.setup().clear(field)

    expect(onChange).toHaveBeenLastCalledWith('')
  })
})
