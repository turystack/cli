// turystack:file-if phone_proof && sign_in_password || phone_proof && sign_in_code
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '@turystack/react-testing'

import messages from '@/i18n/__BASE_LOCALE__/index'
import { IdentifierField } from '@/ui/identifier-field/identifier-field'

const copy = messages.iam.signIn.identifier
const onChange = vi.fn()

function Field({ initial = '', invalid = false }) {
  const [value, setValue] = useState(initial)

  function handleChange(next: string) {
    onChange(next)
    setValue(next)
  }

  return (
    <IdentifierField
      invalid={invalid}
      name="identifier"
      onBlur={vi.fn()}
      onChange={handleChange}
      value={value}
    />
  )
}

describe('IdentifierField', () => {
// turystack:if identify_email && identify_phone
  it('takes the phone or the e-mail, starting over when the person changes which', async () => {
    const user = userEvent.setup()

    renderWithProviders(<Field initial="+5511998877665" />)
    await user.click(
      screen.getByRole('radio', {
        name: copy.email.label,
      }),
    )
    expect(onChange).toHaveBeenLastCalledWith('')

    await user.type(
      screen.getByRole('textbox', {
        name: copy.email.label,
      }),
      'ana@acme.test',
    )
    expect(onChange).toHaveBeenLastCalledWith('ana@acme.test')
  })

// turystack:if sign_in_password && phone_proof && email_proof && sign_in_email_code && !sign_in_phone_code || sign_in_password && phone_proof && email_proof && !sign_in_email_code && sign_in_phone_code
  it('takes one contact alone where the code goes to no other', () => {
    renderWithProviders(
      <IdentifierField
        invalid={false}
        kind="__CODE_CONTACT__"
        name="identifier"
        onBlur={vi.fn()}
        onChange={vi.fn()}
        value=""
      />,
    )

    expect(screen.queryByRole('radio')).toBeNull()
    expect(
      screen.getByRole('textbox', {
        name: copy.__CODE_CONTACT__.label,
      }),
    ).toBeDefined()
  })
// turystack:end
// turystack:else
// turystack:if identify_phone
  it('takes the phone as the API does', async () => {
    renderWithProviders(<Field />)

    await userEvent.setup().type(screen.getByRole('textbox'), '+5511998877665')

    expect(onChange).toHaveBeenLastCalledWith('+5511998877665')
  })
// turystack:else
  it('takes the e-mail as the API does', async () => {
    renderWithProviders(<Field />)

    await userEvent.setup().type(screen.getByRole('textbox'), 'ana@acme.test')

    expect(onChange).toHaveBeenLastCalledWith('ana@acme.test')
  })
// turystack:end
// turystack:end

  it('marks a contact that is not one, and says why @state-exposed @compound-state', () => {
// turystack:if identify_phone
    renderWithProviders(<Field initial="+55" invalid />)
// turystack:else
    renderWithProviders(<Field initial="ana@" invalid />)
// turystack:end

    expect(screen.getByRole('textbox').getAttribute('aria-invalid')).toBe(
      'true',
    )
// turystack:if identify_phone
    expect(screen.getByText(copy.phone.invalid)).toBeDefined()
// turystack:else
    expect(screen.getByText(copy.email.invalid)).toBeDefined()
// turystack:end
  })
})
